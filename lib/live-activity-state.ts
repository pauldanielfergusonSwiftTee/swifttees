// Keep the existing native ContentState shape so older installed apps still
// receive safe data. A negative score is a display-only hidden-score marker.
type Row={name:string;points:number;through:number;frozen:boolean};
type Options={tournamentName:string;roundName:string;revealed:boolean;locked:boolean;blur:boolean;cutoff:number;rows:Row[]};
export function buildLiveActivityState({tournamentName,roundName,revealed,locked,blur,cutoff,rows}:Options){
  const safeRow=(row?:Row)=>({
    name:row?(locked&&row.frozen?"🔒 "+row.name:row.name):"",
    points:row?(locked&&blur&&row.frozen?-1:row.points):0,
  });
  if(revealed)return {tournamentName,roundName,leaderName:"Results are in!",leaderPoints:0,secondName:"Tap for ceremony",secondPoints:0,thirdName:"",thirdPoints:0,progress:"Tap to reveal",status:"REVEAL"};
  const [first,second,third]=[0,1,2].map(i=>safeRow(rows[i]));
  const through=Math.max(0,...rows.map(r=>r.through));
  return {tournamentName,roundName,leaderName:first.name,leaderPoints:first.points,secondName:second.name,secondPoints:second.points,thirdName:third.name,thirdPoints:third.points,
    progress:locked?`After ${cutoff}`:through>0?`Thru ${through}`:"Starting",
    status:locked?"FROZEN":"LIVE"};
}
