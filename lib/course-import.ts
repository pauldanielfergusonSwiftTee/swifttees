import type {CourseDefinition,CourseHole} from "./courses";
const clean=(x:unknown,max=120)=>typeof x==="string"?x.trim().slice(0,max):"";
const number=(x:unknown)=>x===null||x===undefined||x===""?0:Number(x);
const slug=(x:string)=>x.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,45);
export type CourseSearchResult={id:string;name:string;club:string;location:string};
export function searchResults(raw:any):CourseSearchResult[]{
  if(!Array.isArray(raw?.courses))return [];
  return raw.courses.slice(0,25).map((c:any)=>({id:String(c.id??""),name:clean(c.course_name)||clean(c.club_name),club:clean(c.club_name),location:[c.location?.city,c.location?.state,c.location?.country].map((v:unknown)=>clean(v)).filter(Boolean).join(", ")})).filter((c:CourseSearchResult)=>/^[a-zA-Z0-9_-]{1,50}$/.test(c.id)&&c.name);
}
export function teeOptions(raw:any,providerId:string):CourseDefinition[]{
  const c=raw?.course??raw;
  const name=clean(c?.course_name)||clean(c?.club_name);
  const club=clean(c?.club_name)||name;
  if(!name||!c?.tees||typeof c.tees!=="object")return [];
  const options:CourseDefinition[]=[];
  for(const [group,tees] of Object.entries(c.tees)){
    if(!Array.isArray(tees))continue;
    for(const t of tees){
      if(!Array.isArray(t?.holes)||t.holes.length!==18)continue;
      const teeName=clean(t.tee_name,50)||"Tee";
      const teeGroup=clean(group,30);
      const id="gca-"+providerId+"-"+(slug(teeGroup)||"tee")+"-"+(slug(teeName)||"tee");
      if(options.some(o=>o.id===id))continue;
      const holes:CourseHole[]=t.holes.map((h:any,i:number)=>({hole:i+1,par:number(h.par),yards:number(h.yardage),strokeIndex:number(h.handicap)}));
      options.push({id,name,shortName:name+" · "+teeName+(teeGroup?" ("+teeGroup+")":""),club,teeName,teeGroup,source:"GolfCourseAPI",courseRating:number(t.course_rating)||undefined,slopeRating:number(t.slope_rating)||undefined,holes,par:holes.reduce((a,h)=>a+h.par,0),yards:holes.reduce((a,h)=>a+h.yards,0)});
    }
  }
  return options;
}
export function validateCourse(raw:any):CourseDefinition{
  const id=clean(raw?.id,160),name=clean(raw?.name),club=clean(raw?.club),teeName=clean(raw?.teeName,50),teeGroup=clean(raw?.teeGroup,30);
  if(!/^gca-[a-zA-Z0-9_-]+$/.test(id)||!name||!club||!teeName)throw Error("Missing course or tee details.");
  if(!Array.isArray(raw?.holes)||raw.holes.length!==18)throw Error("A complete 18-hole scorecard is required.");
  const holes:CourseHole[]=raw.holes.map((h:any,i:number)=>{
    const par=number(h.par),yards=number(h.yards),strokeIndex=number(h.strokeIndex);
    if(!Number.isInteger(par)||par<2||par>7||!Number.isInteger(yards)||yards<1||yards>1000||!Number.isInteger(strokeIndex)||strokeIndex<1||strokeIndex>18)throw Error("Check par, yardage and stroke index on hole "+(i+1)+".");
    return {hole:i+1,par,yards,strokeIndex};
  });
  if(new Set(holes.map(h=>h.strokeIndex)).size!==18)throw Error("Stroke indexes must each occur once (1–18).");
  const courseRating=number(raw.courseRating),slopeRating=number(raw.slopeRating);
  return {id,name,club,teeName,teeGroup,shortName: name+" · "+teeName+(teeGroup?" ("+teeGroup+")":""),source:"GolfCourseAPI",holes,par:holes.reduce((a,h)=>a+h.par,0),yards:holes.reduce((a,h)=>a+h.yards,0),courseRating:courseRating>=40&&courseRating<=90?courseRating:undefined,slopeRating:Number.isInteger(slopeRating)&&slopeRating>=55&&slopeRating<=155?slopeRating:undefined};
}
