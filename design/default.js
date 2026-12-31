// Placeholder collision in local metres. Run node design/import.js your-room.glb to replace.
// Each entry is [kind, centre X, top Y, centre Z, width, height, depth].
const RoomAsset={version:'circuit-8m',glb:null,boxes:[
 ['post',3.68,7.62,3.68,.61,7.62,.61],['post',-3.68,7.62,3.68,.61,7.62,.61],
 ['post',3.68,7.62,-3.68,.61,7.62,.61],['post',-3.68,7.62,-3.68,.61,7.62,.61],
 ['cover',2.35,1.26,2.42,2.1,1.26,1.18],['cover',-2.35,1.26,-2.42,2.1,1.26,1.18]
]};
for(let a of [-1,1])for(let b of [-1,1]){
 RoomAsset.boxes.push(['wall',a*2.47,7.62,b*3.86,1.86,7.62,.26],['wall',a*3.86,7.62,b*2.47,.26,7.62,1.86])
}
if(typeof module!=='undefined')module.exports=RoomAsset;
