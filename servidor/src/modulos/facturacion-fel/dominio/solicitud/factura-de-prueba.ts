import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { DocumentoNoFacturable, problema } from '../documento/errores.js';

/** La factura de prueba es la más simple de cada régimen; los que no la tienen todavía no se prueban así. */
const TIPO_DEL_REGIMEN: Readonly<Record<string, string>> = {
  general: 'FACT',
  pequeno_contribuyente: 'FPEQ',
  pequeno_contribuyente_electronico: 'FPEQ',
};

/** Sale al ambiente de pruebas: la dirección no tiene que ser la real. */
const DIRECCION = {
  direccion: 'Ciudad',
  codigoPostal: '01001',
  municipio: 'Guatemala',
  departamento: 'Guatemala',
  pais: 'GT',
};

interface Datos {
  nit: string;
  nombre: string;
  regimenIva: string;
  codigoDeEstablecimiento: number;
  /** `aaaa-mm-ddThh:mm:ss-06:00`. */
  emitidoEn: string;
}

/** Un quetzal a consumidor final. */
export function facturaDePrueba({ nit, nombre, regimenIva, ...resto }: Datos): DocumentoNeutral {
  const tipoDte = TIPO_DEL_REGIMEN[regimenIva];
  if (!tipoDte) {
    const mensaje = 'Todavía no hay factura de prueba para el régimen de IVA de su empresa.';
    throw new DocumentoNoFacturable([problema('tipo_de_dte_no_admitido', 'tipoDte', mensaje)]);
  }
  const emisor = { nit, razonSocial: nombre, nombreComercial: nombre, direccion: DIRECCION, regimenIva };
  const linea = { clase: 'servicio' as const, descripcion: 'Factura de prueba', unidad: 'UND', cantidad: '1' };
  const montos = { precioUnitario: '1.00', descuentoCentavos: 0, totalCentavos: 100 };
  return {
    tipoDte,
    emitidoEn: resto.emitidoEn,
    fechaDeEntrega: null,
    emisor: { ...emisor, codigoDeEstablecimiento: resto.codigoDeEstablecimiento },
    receptor: { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor final', correo: null, direccion: null },
    lineas: [{ ...linea, ...montos, claseFiscal: 'gravada', escenarioDeExencion: null }],
    totalCentavos: 100,
    abonos: [],
    notaSobre: null,
  };
}
