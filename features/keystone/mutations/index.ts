import { mergeSchemas } from "@graphql-tools/schema";
import type { GraphQLSchema } from 'graphql';
import redirectToInit from "./redirectToInit";
import { storeLogoTypeDefs, storeLogo } from "./storeLogo";
import {ensureTravelOnboardingPhase,setOnboardingStatus} from './onboarding';
import {requestManagerApproval,decideManagerApproval} from '../utils/managerApproval';
import {operators,submitInquiry,viewProposal,acceptProposal,viewItinerary,viewTripPortal,payInvoice,confirmInvoicePayment,publicDestinations,publicDestination,publicAgency,viewInvoice,lookupBooking} from './travel';
import {journeyOperators,publicJourneys,publicJourney,bookJourney,subscribeNewsletter} from './journeys';
import {GraphQLScalarType,Kind} from 'graphql';
const allOperators={...operators,...journeyOperators};
const GraphQLJSON=new GraphQLScalarType({name:'TravelJSON',serialize:(v:any)=>v,parseValue:(v:any)=>v,parseLiteral:function lit(a:any):any{switch(a.kind){case Kind.OBJECT:return Object.fromEntries(a.fields.map((f:any)=>[f.name.value,lit(f.value)]));case Kind.LIST:return a.values.map(lit);case Kind.INT:return Number(a.value);case Kind.FLOAT:return Number(a.value);case Kind.NULL:return null;default:return (a as any).value;}}});

const graphql = String.raw;

export function extendGraphqlSchema(baseSchema: GraphQLSchema) {
  return mergeSchemas({
    schemas: [baseSchema],
    typeDefs: graphql`
      scalar TravelJSON
      type Query {
        redirectToInit: Boolean
        viewProposal(token:String!): TravelJSON
        viewItinerary(token:String!): TravelJSON
        viewTripPortal(token:String!): TravelJSON
        publicDestinations: TravelJSON
        publicDestination(slug:String!): TravelJSON
        publicAgency: TravelJSON
        viewInvoice(token:String!): TravelJSON
        lookupBooking(email:String!,code:String!): TravelJSON
        publicJourneys: TravelJSON
        publicJourney(slug:String!): TravelJSON
      }
      type Mutation {
        ${Object.keys(allOperators).map(name=>`${name}(input:TravelJSON!): TravelJSON`).join('\n')}
        submitInquiry(input:TravelJSON!): TravelJSON
        bookJourney(input:TravelJSON!): TravelJSON
        subscribeNewsletter(email:String!): TravelJSON
        requestManagerApproval(actionType:String!,targetId:String!,amountCents:Int,reason:String!): TravelJSON
        decideManagerApproval(approvalId:ID!,decision:String!): TravelJSON
        ensureTravelOnboardingPhase(phase:String!,template:String!): TravelJSON
        setOnboardingStatus(status:String!): TravelJSON
        acceptProposal(token:String!,optionId:ID!,name:String!,idempotencyKey:String!): TravelJSON
        payInvoice(token:String!,idempotencyKey:String!): TravelJSON
        confirmInvoicePayment(token:String!,paymentIntentId:String!): TravelJSON
      }
    ` + storeLogoTypeDefs,
    resolvers: {
      TravelJSON: GraphQLJSON,
      Query: {storeLogo, redirectToInit,viewProposal,viewItinerary,viewTripPortal,publicDestinations,publicDestination,publicAgency,viewInvoice,lookupBooking,publicJourneys,publicJourney},
      Mutation: {requestManagerApproval,decideManagerApproval,ensureTravelOnboardingPhase:(_r:any,a:any,c:any)=>ensureTravelOnboardingPhase(c,a),setOnboardingStatus,...Object.fromEntries(Object.entries(allOperators).map(([name,handler])=>[name,(_root:any,{input}:any,context:any)=>handler(context,input)])),submitInquiry,acceptProposal,payInvoice,confirmInvoicePayment,bookJourney,subscribeNewsletter},
    },
  });
}