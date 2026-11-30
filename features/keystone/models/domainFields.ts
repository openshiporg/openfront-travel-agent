import { list, graphql } from "@keystone-6/core";
import { text, integer, select, virtual } from "@keystone-6/core/fields";
import { randomBytes } from "node:crypto";
import { permissions } from "../access";
export const currency = () => text({defaultValue:"USD",validation:{match:{regex:/^[A-Z]{3}$/,explanation:"ISO 4217 currency"}}});
export const cents = () => integer({defaultValue:0});
export const bps = () => integer({defaultValue:0,validation:{min:0,max:10000}});
export const state = (values:string[]) => select({type:"enum",options:values.map(value=>({label:value,value})),defaultValue:values[0],access:{create:()=>false,update:()=>false}});
export const code = (prefix:string) => text({isIndexed:"unique",hooks:{resolveInput:({operation,resolvedData,fieldKey})=> operation==="create" ? `${prefix}-${randomBytes(8).toString("hex").toUpperCase()}`:resolvedData[fieldKey]},access:{update:()=>false}});
export const domainAccess = (permission:keyof typeof permissions, evidence=false) => ({operation:{query:permissions[permission],create:evidence?()=>false:permissions[permission],update:evidence?()=>false:permissions[permission],delete:()=>false}});
export const tripSum = (kind:string) => virtual({field:graphql.field({type:graphql.Int,async resolve(item:any,_args,context:any){
const trip=await context.prisma.trip.findUnique({where:{id:item.id},include:{components:true,invoices:true}});
const live=(trip?.components||[]).filter((x:any)=>x.bookingStatus!=="cancelled");
const sell=live.reduce((n:number,x:any)=>n+x.sellCents,trip?.planningFeeCents||0);
// The agency only collects the planning fee and agency_collects components; the rest is paid to suppliers directly.
const collectible=live.filter((x:any)=>x.paymentModel==="agency_collects").reduce((n:number,x:any)=>n+x.sellCents,trip?.planningFeeCents||0);
const collected=(trip?.invoices||[]).filter((x:any)=>x.status!=="refunded").reduce((n:number,x:any)=>n+x.collectedCents,0);
return kind==="sell"?sell:kind==="collected"?collected:kind==="balance"?Math.max(collectible-collected,0):live.reduce((n:number,x:any)=>n+x.commissionCents,0);
}})});

/** Read-only "$1,200.00" for Models lists, so staff never read raw cents. No column in the database. */
export const moneyShown = (centsField:string) => virtual({field:graphql.field({type:graphql.String,resolve(item:any){
 const n=Number(item[centsField]||0);const cur=/^[A-Z]{3}$/.test(item.currencyCode||'')?item.currencyCode:'USD';
 try{return new Intl.NumberFormat('en-US',{style:'currency',currency:cur}).format(n/100);}catch{return (n/100).toFixed(2)+' '+cur;}
}}),label:'Amount',ui:{createView:{fieldMode:'hidden'},itemView:{fieldMode:'read'}}});
