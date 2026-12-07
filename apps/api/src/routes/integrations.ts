import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const integrationsRouter=Router();
const catalog=[
 {provider:"WHATSAPP",name:"Meta WhatsApp Cloud API",required:["WHATSAPP_ACCESS_TOKEN","WHATSAPP_PHONE_NUMBER_ID","WHATSAPP_APP_SECRET","WHATSAPP_WEBHOOK_VERIFY_TOKEN"]},
 {provider:"GOOGLE_APPS_SCRIPT",name:"Google Apps Script and Gmail",required:["GOOGLE_APPS_SCRIPT_WEBHOOK_URL","GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN"]},
 {provider:"GOOGLE_SIGN_IN",name:"Google sign-in",required:["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET"]},
 {provider:"OLLAMA",name:"Ollama AI runtime",required:["OLLAMA_BASE_URL","OLLAMA_ANALYST_MODEL","OLLAMA_REVIEWER_MODEL"]},
 {provider:"PAYMENT_GATEWAY",name:"Payment gateway",required:["PAYMENT_GATEWAY_API_KEY","PAYMENT_GATEWAY_WEBHOOK_SECRET"]},
 {provider:"BANK_FEED",name:"Bank feed",required:["BANK_FEED_API_KEY","BANK_FEED_API_SECRET"]},
 {provider:"ECOMMERCE",name:"E-commerce connector",required:["ECOMMERCE_API_URL","ECOMMERCE_API_TOKEN"]},
 {provider:"DELIVERY",name:"Delivery provider",required:["DELIVERY_API_URL","DELIVERY_API_TOKEN"]},
 {provider:"GENERIC_WEBHOOK",name:"Custom API and webhooks",required:["GENERIC_WEBHOOK_SECRET"]}
] as const;
async function ensureCatalog(){
 for(const item of catalog)await prisma.integrationConfig.upsert({where:{provider:item.provider},create:{provider:item.provider,name:item.name,metadata:{requiredSecrets:item.required}},update:{name:item.name,metadata:{requiredSecrets:item.required}}});
}
const updateSchema=z.object({enabled:z.boolean().optional(),endpoint:z.string().url().max(500).optional().nullable(),secretRef:z.string().trim().max(160).optional().nullable(),metadata:z.record(z.string(),z.string().max(500)).refine(v=>!Object.keys(v).some(k=>/secret|token|password|api.?key|credential/i.test(k)),{message:"Store secrets in environment variables, not integration metadata."}).optional()});
integrationsRouter.get("/",requireAuth,requireOwner,async(_req,res)=>{
 try{
  await ensureCatalog();
  const data=await prisma.integrationConfig.findMany({orderBy:{name:"asc"}});
  res.json({data:data.map(x=>{const item=catalog.find(c=>c.provider===x.provider);const required=item?.required||[];return{...x,requiredSecrets:required,configured:required.every(key=>Boolean(process.env[key])),lastError:x.lastError||null};})});
 }catch{res.status(503).json({error:"Integration settings are unavailable."});}
});
integrationsRouter.patch("/:provider",requireAuth,requireOwner,async(req,res)=>{
 const p=updateSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Invalid integration configuration.",details:p.error.flatten()});return;}
 const provider=String(req.params.provider).toUpperCase();if(!catalog.some(x=>x.provider===provider)){res.status(404).json({error:"Integration provider not found."});return;}
 if(p.data.enabled===true){const item=catalog.find(x=>x.provider===provider);const missing=(item?.required||[]).filter(key=>!process.env[key]);if(missing.length){res.status(400).json({error:"Cannot enable an integration until its required environment variables are configured.",missing});return;}}
 if(p.data.endpoint){try{const url=new URL(p.data.endpoint);if(url.protocol!=="https:"&&url.hostname!=="localhost"&&url.hostname!=="127.0.0.1"){res.status(400).json({error:"Integration endpoints must use HTTPS."});return;}if(url.username||url.password){res.status(400).json({error:"Do not put credentials in integration URLs. Use environment secrets."});return;}}catch{res.status(400).json({error:"Invalid integration endpoint."});return;}}
 try{const data=await prisma.integrationConfig.update({where:{provider:provider as never},data:{...p.data,status:"CONFIGURED",lastError:null,createdById:req.authUser!.id}});res.json({data});}
 catch{res.status(503).json({error:"Integration settings could not be saved."});}
});
integrationsRouter.post("/:provider/test",requireAuth,requireOwner,async(req,res)=>{
 const provider=String(req.params.provider).toUpperCase();
 try{
  await ensureCatalog();
  const config=await prisma.integrationConfig.findUnique({where:{provider:provider as never}});
  if(!config){res.status(404).json({error:"Integration provider not found."});return;}
  const item=catalog.find(x=>x.provider===provider);const required=item?.required||[];
  const missing=required.filter(key=>!process.env[key]);
  if(missing.length){const data=await prisma.integrationConfig.update({where:{provider:provider as never},data:{status:"NOT_CONFIGURED",lastTestedAt:new Date(),lastError:"Missing environment variables: "+missing.join(", ")}});res.status(400).json({error:"Integration is not fully configured.",data:{status:data.status,missing}});return;}
  let status:"CONNECTED"|"CONFIGURED"="CONFIGURED",detail="Credentials are present. A live provider check is not available for this connector.";
  if(provider==="WHATSAPP"){
   const version=process.env.WHATSAPP_GRAPH_API_VERSION||"v27.0";
   const response=await fetch("https://graph.facebook.com/"+version+"/"+encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID!),{headers:{Authorization:"Bearer "+process.env.WHATSAPP_ACCESS_TOKEN},signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw new Error("Meta Graph API rejected the credentials or phone-number ID.");
   status="CONNECTED";detail="Meta WhatsApp Cloud API credentials and phone-number ID verified.";
  }else if(provider==="OLLAMA"){
   const base=(process.env.OLLAMA_BASE_URL||"http://localhost:11434").replace(/\/$/,"");
   const response=await fetch(base+"/api/tags",{signal:AbortSignal.timeout(5000)});
   if(!response.ok)throw new Error("Ollama API is not reachable.");
   const body=await response.json() as {models?:Array<{name:string}>};const names=(body.models||[]).map(x=>x.name);
   const missingModels=[process.env.OLLAMA_ANALYST_MODEL||"qwen2.5-coder:7b",process.env.OLLAMA_REVIEWER_MODEL||"qwen2.5:7b"].filter(name=>!names.some(n=>n===name||n.startsWith(name+":")));
   if(missingModels.length)throw new Error("Missing Ollama models: "+missingModels.join(", "));
   status="CONNECTED";detail="Ollama is reachable and both configured models are available.";
  }else if(provider==="GOOGLE_APPS_SCRIPT"){
   const response=await fetch(process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL!,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN,type:"health_check"}),signal:AbortSignal.timeout(8000)});
   const body=await response.json().catch(()=>null) as {result?:{ok?:boolean}}|null;
   if(!response.ok||body?.result?.ok!==true)throw new Error("Google Apps Script health check failed. Redeploy the latest Code.gs.");
   status="CONNECTED";detail="Google Apps Script webhook accepted a health check.";
  }else if(provider==="GOOGLE_SIGN_IN"){status="CONFIGURED";detail="Google OAuth credentials are present; browser redirect and authorized origins still need to be verified.";}
  const data=await prisma.integrationConfig.update({where:{provider:provider as never},data:{status,lastTestedAt:new Date(),lastError:null}});
  res.json({data:{status:data.status,detail,configured:true}});
 }catch(error){
  const message=error instanceof Error?error.message:"Integration connection test failed.";
  await prisma.integrationConfig.update({where:{provider:provider as never},data:{status:"ERROR",lastTestedAt:new Date(),lastError:message.slice(0,500)}}).catch(()=>undefined);
  res.status(502).json({error:message});
 }
});
