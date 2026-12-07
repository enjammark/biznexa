export function parseCsv(text:string):string[][] {
  const source=text.replace(/^\uFEFF/,"");
  const rows:string[][]=[];let row:string[]=[];let cell="";let quoted=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(ch==='"'){
      if(quoted&&source[i+1]==='"'){cell+='"';i++;}
      else quoted=!quoted;
    }else if(ch===","&&!quoted){row.push(cell);cell="";}
    else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&source[i+1]==="\n")i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}
    else cell+=ch;
  }
  if(cell.length||row.length){row.push(cell);if(row.some(v=>v.trim()))rows.push(row);}
  if(quoted)throw new Error("The CSV contains an unclosed quoted field.");
  return rows;
}
export function csvHeaderMap(header:string[]):Record<string,number>{
  return Object.fromEntries(header.map((value,index)=>[value.trim().toLowerCase().replace(/[^a-z0-9]/g,""),index]));
}
