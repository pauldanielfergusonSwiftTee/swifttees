import {NextRequest,NextResponse} from "next/server";
import {createHmac,timingSafeEqual} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {searchResults,teeOptions,validateCourse} from "@/lib/course-import";

const COOKIE="swifttees_course_admin";
const lifetime=60*60*8;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function signature(exp:string,secret:string){return createHmac("sha256",secret).update("swifttees-course-library:"+exp).digest("hex");}
function authorized(req:NextRequest,secret:string){
  const [exp,sig]=String(req.cookies.get(COOKIE)?.value??"").split(".");
  return Boolean(exp&&sig&&Number(exp)>Date.now()&&equal(sig,signature(exp,secret)));
}
function db(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw Error("Course library database is not configured.");
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
async function golf(path:string){
  const key=process.env.GOLFCOURSE_API_KEY;
  if(!key)throw Error("Course search is not connected yet. Add GOLFCOURSE_API_KEY in Vercel.");
  const options=(scheme:string)=>({headers:{Authorization:scheme+" "+key,Accept:"application/json"},cache:"no-store" as const,signal:AbortSignal.timeout(12000)});
  let res=await fetch("https://api.golfcourseapi.com"+path,options("Key"));
  if(res.status===401)res=await fetch("https://api.golfcourseapi.com"+path,options("Bearer"));
  if(res.status===429)throw Error("Golf course search daily limit reached. Try tomorrow or use a saved course.");
  if(!res.ok)throw Error("Golf course provider returned "+res.status+". Check your API key or try later.");
  return res.json();
}
async function list(){
  const {data,error}=await db().from("course_library").select("definition").order("created_at",{ascending:false});
  if(error)throw Error("Could not load the saved course library.");
  return data.map(r=>r.definition);
}
export async function POST(req:NextRequest){
  const origin=req.headers.get("origin");
  if(origin&&origin!==req.nextUrl.origin)return json({error:"Request not allowed."},403);
  if(!req.headers.get("content-type")?.includes("application/json"))return json({error:"Invalid request."},400);
  const secret=process.env.ADMIN_PASSWORD;
  if(!secret)return json({error:"Admin access is not configured."},503);
  try{
    const body=await req.json();
    if(body.action==="unlock"){
      if(typeof body.password!=="string"||!equal(body.password,secret))return json({error:"Incorrect admin password."},401);
      const exp=String(Date.now()+lifetime*1000);
      const response=json({courses:await list(),configured:Boolean(process.env.GOLFCOURSE_API_KEY)});
      response.cookies.set(COOKIE,exp+"."+signature(exp,secret),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/api/course-library",maxAge:lifetime});
      return response;
    }
    if(!authorized(req,secret))return json({error:"Unlock the course library with your admin password."},401);
    if(body.action==="list")return json({courses:await list(),configured:Boolean(process.env.GOLFCOURSE_API_KEY)});
    if(body.action==="search"){
      const query=typeof body.query==="string"?body.query.trim():"";
      if(query.length<3||query.length>100)return json({error:"Enter at least three characters."},400);
      return json({results:searchResults(await golf("/v1/search?"+new URLSearchParams({search_query:query})))});
    }
    if(body.action==="details"){
      const id=String(body.id??"");
      if(!/^[a-zA-Z0-9_-]{1,50}$/.test(id))return json({error:"Invalid course ID."},400);
      return json({tees:teeOptions(await golf("/v1/courses/"+encodeURIComponent(id)),id)});
    }
    if(body.action==="save"){
      const course=validateCourse(body.course);
      const client=db();
      const {error}=await client.from("course_library").insert({id:course.id,definition:course});
      if(error&&error.code!=="23505")throw Error("Could not save the course to Supabase.");
      const saved=(await list()).find(c=>c.id===course.id);
      if(!saved)throw Error("Could not read back the saved course.");
      return json({course:saved,courses:await list(),existing:error?.code==="23505"});
    }
    return json({error:"Unknown action."},400);
  }catch(error){return json({error:error instanceof Error?error.message:"Course library unavailable."},400);}
}
