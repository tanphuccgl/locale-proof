"use strict";
const crypto = require("node:crypto"), config = require("./billing-config.json");
const CACHE_MS = 12 * 60 * 60 * 1000, PREFIX = "localeProof";
class License {
  constructor(context) { this.context = context; }
  async request(action, body) {
    const response = await fetch("https://api.polar.sh/v1/customer-portal/license-keys/" + action, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({organization_id:config.organizationId,...body}), signal:AbortSignal.timeout(12000) });
    if (!response.ok) throw Error(`Polar licensing request failed (HTTP ${response.status}). Retry later or manage your license in Polar.`);
    return response.status === 204 ? null : response.json();
  }
  check(d) { if (d.status !== "granted" || d.organization_id !== config.organizationId || d.benefit_id !== config.benefitId || (d.expires_at && Date.parse(d.expires_at) <= Date.now())) throw Error("This license is expired, revoked, or belongs to another product."); return d; }
  validate(key,id) { return this.request("validate",{key,benefit_id:config.benefitId,...(id?{activation_id:id}:{})}).then(d=>this.check(d)); }
  async activate(key) {
    const old=await this.context.secrets.get(PREFIX+".licenseKey"), state=this.context.globalState.get(PREFIX+".entitlement");
    if(old&&old!==key&&state?.activationId)throw Error("Deactivate the current license before activating a different key.");
    await this.validate(key);let id=old===key?state?.activationId:null;
    if(!id){let install=this.context.globalState.get(PREFIX+".installation");if(!install){install=crypto.randomUUID();await this.context.globalState.update(PREFIX+".installation",install);}id=(await this.request("activate",{key,label:"Locale Proof VS Code "+install})).id;}
    const d=await this.validate(key,id);await this.context.secrets.store(PREFIX+".licenseKey",key);await this.context.globalState.update(PREFIX+".entitlement",{activationId:id,verifiedAt:Date.now(),expiresAt:d.expires_at||null});return true;
  }
  async isPro(){const key=await this.context.secrets.get(PREFIX+".licenseKey"),s=this.context.globalState.get(PREFIX+".entitlement");if(!key||!s?.activationId)return false;const age=Date.now()-s.verifiedAt;if(age>=0&&age<CACHE_MS&&(!s.expiresAt||Date.parse(s.expiresAt)>Date.now()))return true;try{const d=await this.validate(key,s.activationId);await this.context.globalState.update(PREFIX+".entitlement",{...s,verifiedAt:Date.now(),expiresAt:d.expires_at||null});return true;}catch{await this.context.globalState.update(PREFIX+".entitlement",{...s,verifiedAt:0});return false;}}
  async deactivate(){const key=await this.context.secrets.get(PREFIX+".licenseKey"),s=this.context.globalState.get(PREFIX+".entitlement");if(key&&s?.activationId)await this.request("deactivate",{key,activation_id:s.activationId});await this.context.secrets.delete(PREFIX+".licenseKey");await this.context.globalState.update(PREFIX+".entitlement",undefined);}
}
module.exports={License};
