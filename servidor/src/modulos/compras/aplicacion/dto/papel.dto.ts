import type { DestinatarioPosible } from '../../dominio/destinatarios.js';
import type { OrdenDto } from './orden.dto.js';

export interface EmpresaDelPapel {
  nombre: string;
  nit: string | null;
  correo: string | null;
}

/** Lo que dice la orden en papel o en un mensaje; sin precios llegan nulos. */
export interface PapelDeOrden {
  empresa: EmpresaDelPapel;
  orden: OrdenDto;
}

export interface NumeroDeWhatsApp {
  nombre: string;
  numero: string;
}

/** Lo que la ventana «Enviar al proveedor» necesita. */
export interface EnvioDeOrdenDto {
  /** El mensaje listo para WhatsApp. */
  texto: string;
  whatsapp: NumeroDeWhatsApp[];
  /** Vacío si el servidor de correo no está configurado. */
  destinatarios: DestinatarioPosible[];
  correoConfigurado: boolean;
  /** La versión anterior que ya se había enviado, si la hay. */
  reemplazaVersion: number | null;
}

export interface PedidoDeCorreo {
  ordenId: string;
  destinatarios: { origen: 'tercero' | 'contacto'; origenId: string }[];
}
