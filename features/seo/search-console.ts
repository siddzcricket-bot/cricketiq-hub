// Server-side Search Console integration. This service account has read-only
// access and its private key is never sent to the browser or saved in Git.
type SearchRow = { keys?: string[]; clicks:number; impressions:number; ctr:number; position:number }
type Result = { status:'not-configured' | 'unavailable' } | { status:'ready'; from:string; to:string; rows:SearchRow[]; total:SearchRow|null }
const base64url = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const encode = (data:unknown) => base64url(new TextEncoder().encode(JSON.stringify(data)))
async function accessToken(credentials:{client_email:string;private_key:string}) {
  const now=Math.floor(Date.now()/1000)
  const claim=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:credentials.client_email,scope:'https://www.googleapis.com/auth/webmasters.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})
  const pem=credentials.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'')
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(claim))
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:claim+'.'+base64url(new Uint8Array(signature))}),cache:'no-store'})
  if(!response.ok)throw Error('Search Console authentication failed')
  const data=await response.json()
  if(typeof data.access_token!=='string')throw Error('Missing access token')
  return data.access_token as string
}
export async function searchConsoleReport():Promise<Result> {
  const raw=process.env.GSC_SERVICE_ACCOUNT_JSON, property=process.env.GSC_PROPERTY
  if(!raw||!property)return {status:'not-configured'}
  try{
    const credentials=JSON.parse(raw)
    if(typeof credentials.client_email!=='string'||typeof credentials.private_key!=='string')throw Error('Invalid credentials')
    const token=await accessToken(credentials)
    // Search Console reports Pacific Time dates; leave three days for processing.
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
    const end=Date.parse(today+'T00:00:00Z')-3*86400000
    const to=new Date(end).toISOString().slice(0,10),from=new Date(end-27*86400000).toISOString().slice(0,10)
    const endpoint='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)+'/searchAnalytics/query'
    async function query(dimensions:string[],rowLimit:number):Promise<SearchRow[]> {
      const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({startDate:from,endDate:to,dimensions,rowLimit,type:'web'}),cache:'no-store'})
      if(!response.ok)throw Error('Search Console query failed')
      const result=await response.json()
      return Array.isArray(result.rows)?result.rows:[]
    }
    const [rows,total]=await Promise.all([query(['page'],30),query([],1)])
    return {status:'ready',from,to,rows,total:total[0]??null}
  }catch{return {status:'unavailable'}}
}
