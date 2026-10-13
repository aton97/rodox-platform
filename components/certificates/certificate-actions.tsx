"use client";
import { Check, Copy, Download, Link2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
export function CertificatePrintButton(){return <button className="button button--primary certificate-print" type="button" onClick={()=>window.print()}><Download/>Descargar PDF</button>}

export function CopyCertificateLink({serial}:{serial:string}){
 const [copied,setCopied]=useState(false);
 async function copy(){await navigator.clipboard.writeText(`${window.location.origin}/certificates/${serial}`);setCopied(true);window.setTimeout(()=>setCopied(false),1800)}
 return <button className="certificate-copy" type="button" onClick={copy}>{copied?<Check/>:<Link2/>}{copied?"Copiado":"Copiar enlace"}</button>
}

export function CopyCertificateCode({serial}:{serial:string}){
 const [copied,setCopied]=useState(false);
 async function copy(){await navigator.clipboard.writeText(serial);setCopied(true);window.setTimeout(()=>setCopied(false),1800)}
 return <button className="certificate-copy" type="button" onClick={copy} title="Copiar código de verificación">{copied?<Check/>:<Copy/>}<span>{copied?"Copiado":"Copiar"}</span></button>
}

export function ConfirmCertificateButton({children}:{children:string}){
 return <button className="admin-table-action admin-table-action--danger" type="submit" onClick={(event)=>{if(!window.confirm("¿Confirmas que deseas anular este certificado? El historial se conservará."))event.preventDefault()}}><Trash2/>{children}</button>
}

export function CertificateQr({serial}:{serial:string}){
 const [source,setSource]=useState("");
 useEffect(()=>{QRCode.toDataURL(`${window.location.origin}/certificates/${serial}`,{width:180,margin:1,color:{dark:"#082f61",light:"#ffffff"}}).then(setSource)},[serial]);
 // The generated data URL is immutable and intentionally rendered as a native image for printing.
 // eslint-disable-next-line @next/next/no-img-element
 return source?<img className="certificate-public-qr" src={source} alt={`QR de verificación ${serial}`}/>:<span className="certificate-public-qr certificate-public-qr--loading" aria-label="Generando QR"/>;
}
