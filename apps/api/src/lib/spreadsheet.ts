const xmlEscape=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
export function spreadsheetXml(sheetName:string,headers:string[],rows:(string|number|Date|null|undefined)[][]){
 const safeName=sheetName.replace(/[^A-Za-z0-9 _-]/g," ").slice(0,31)||"Export";
 const row=(cells:(string|number|Date|null|undefined)[],header=false)=>"<Row>"+cells.map(value=>{
  if(value===null||value===undefined)return "<Cell><Data ss:Type=\"String\"></Data></Cell>";
  if(value instanceof Date)return "<Cell><Data ss:Type=\"String\">"+xmlEscape(value.toISOString())+"</Data></Cell>";
  if(typeof value==="number"&&Number.isFinite(value))return "<Cell><Data ss:Type=\"Number\">"+value+"</Data></Cell>";
  return "<Cell"+(header?" ss:StyleID=\"Header\"":"")+"><Data ss:Type=\"String\">"+xmlEscape(String(value))+"</Data></Cell>";
 }).join("")+"</Row>";
 return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>'+
 '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+
 '<Styles><Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#4338CA" ss:Pattern="Solid"/></Style></Styles>'+
 '<Worksheet ss:Name="'+xmlEscape(safeName)+'"><Table>'+row(headers,true)+rows.map(r=>row(r)).join("")+'</Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane></WorksheetOptions></Worksheet></Workbook>';
}
