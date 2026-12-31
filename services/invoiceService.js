const mongoose = require("mongoose");
const Order = require("../models/orderModel");
const ValidationError = require("../utils/validationError");

const Invoice = require("../models/invoiceModel");
const InvoiceCounter = require("../models/invoiceCounterModel");


const createInvoiceService = async({order , orderItems , session}) => {
    
    const existingInvoice = await Invoice.findOne({orderId  : order._id , userId : order.userId}).session(session);
    
    if(existingInvoice) {
        
        return existingInvoice;
    }
    
    
    
    const counter = await InvoiceCounter.findOneAndUpdate({_id  :"invoice"} ,
        
        {$inc  :{sequence : 1}},
        
        {new : true , upsert: true , session , setDefaultsOnInsert : true}
        
    );
    
    const invoiceNumber = `NB-INV-${String (counter.sequence).padStart(6,"0")}`;
    
    
    
    //snapshot
    
    const invoiceData = { orderId :order._id , userId : order.userId  ,
        
                        invoiceNumber , invoiceIssuedAt : new Date(),
                        
                        seller : { name :"Naadan Box" , location : "Kollam , Kerala , India" ,
                                    
                                 email : "naadanbox2026@gmail.com"
                        } ,
                        
                        
                        customer : {
                            
            fullName: order.address.fullName,
            phone: order.address.phone,
            addressLine: order.address.addressLine,
            city: order.address.city,
            state: order.address.state,
            pincode: order.address.pincode,
            landmark: order.address.landmark || ""
                            } ,
                            
                            
                            items : orderItems.map((item) => ({
                                                     
           productName: item.productName,
            variantName: item.variantName,
            originalPrice: item.originalPrice,
            price: item.price,
            offerDiscount: item.offerDiscount,
            couponDiscount: item.couponDiscount,
            quantity: item.quantity,
            itemTotal: item.itemTotal
                                
                                
                            })) ,
                            
                            
                            
                            amounts : {
                                
                                
                                 subtotal: order.subtotal,
            productDiscount: order.productDiscount,
            couponDiscount: order.couponDiscount,
            totalDiscount: order.totalDiscount,
            shippingCharge: order.shippingCharge,
            finalAmount: order.finalAmount
                             
                            } ,
                            
                              payment: {
            method: order.paymentMethod,
            status: order.paymentStatus,
            paymentReference: order.razorpayPaymentId || null,
            paymentCompletedAt: order.paymentCompletedAt || null
        }, 
        
        currency : "INR" 
        

   
     } ;
    
    
     const [invoice] = await Invoice.create([invoiceData] , {session});
     
     return invoice ;
    

    
};




const getInvoiceService = async(orderId , userId) => {
    
    
  if(typeof orderId !=="string" || !/^NB[A-F0-9]{16}$/.test(orderId)) {
    throw new ValidationError({order  : "Invalid order ID"})
  }
    
  if(typeof userId !== "string" || !/^[a-fA-F0-9]{24}$/.test(userId) || !mongoose.Types.ObjectId.isValid(userId)) {
    
    throw new ValidationError({user : "Invalid user information" })
   
}



const order = await Order.findOne({orderId , userId}).select("_id").lean();

if(!order) {
    throw new ValidationError({order : "Order not found"})
}



const invoice = await Invoice.findOne({orderId :order._id , userId}).lean();

if(!invoice) {
    
    throw new ValidationError({invoice : "Invoice is not available"})
}

return invoice;

}

module.exports = {createInvoiceService , getInvoiceService};