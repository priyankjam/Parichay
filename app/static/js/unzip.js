/** The pictures inside the small ZIP our own server makes, so each page can be sent as a picture. */
export async function picturesIn(blob,name){
 const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer),files=[];
 for(let at=0;at+30<bytes.length&&view.getUint32(at,true)===0x04034b50;){
  const method=view.getUint16(at+8,true),size=view.getUint32(at+18,true),start=at+30+view.getUint16(at+26,true)+view.getUint16(at+28,true);
  const packed=new Blob([bytes.subarray(start,start+size)]),entry=new TextDecoder().decode(bytes.subarray(at+30,at+30+view.getUint16(at+26,true)));
  const type=entry.endsWith('.png')?'image/png':'image/jpeg',plain=method===8?await new Response(packed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob():packed;
  files.push(new File([plain],`${name}-${files.length+1}.${type==='image/png'?'png':'jpg'}`,{type}));at=start+size;
 }
 return files;
}
