import type {
  DireccionDeDocumento,
  EmisorDeDocumento,
  LineaDeDocumento,
  ReceptorDeDocumento,
} from '../../../core/contratos/facturacion-fel.contratos.js';
import { esDpiValido } from '../../../core/compartido/dominio/objetos-valor/dpi.js';
import { esNitValido } from '../../../core/compartido/dominio/objetos-valor/nit.js';
import { aEscala, potencia } from './decimales.js';
import { problema, type CodigoDeProblema, type ProblemaDeDocumento } from './errores.js';

/** Un campo con su condición: si no se cumple, es un problema. */
export type Regla = readonly [campo: string, cumple: boolean, mensaje: string];

export const revisar = (codigo: CodigoDeProblema, reglas: readonly Regla[]): ProblemaDeDocumento[] =>
  reglas.filter(([, cumple]) => !cumple).map(([campo, , mensaje]) => problema(codigo, campo, mensaje));

export const entre = (texto: string, maximo: number) => texto.trim().length >= 1 && texto.length <= maximo;

const reglasDeDireccion = (campo: string, d: DireccionDeDocumento): Regla[] => [
  [`${campo}.direccion`, entre(d.direccion, 200), 'La dirección es obligatoria y admite hasta 200 caracteres.'],
  [`${campo}.codigoPostal`, /^\d{5}$/.test(d.codigoPostal), 'Falta el código postal (cinco dígitos).'],
  [`${campo}.municipio`, entre(d.municipio, 255), 'Falta el municipio.'],
  [`${campo}.departamento`, entre(d.departamento, 255), 'Falta el departamento.'],
  [`${campo}.pais`, /^[A-Z]{2}$/.test(d.pais), 'El país se escribe con dos letras.'],
];

export function problemasDelEmisor(emisor: EmisorDeDocumento): ProblemaDeDocumento[] {
  const { nit, codigoDeEstablecimiento: codigo } = emisor;
  return revisar('documento_no_valido', [
    ['emisor.nit', nit !== 'CF' && esNitValido(nit), 'El NIT de la empresa no es válido.'],
    ['emisor.razonSocial', entre(emisor.razonSocial, 255), 'La razón social admite de 1 a 255 caracteres.'],
    ['emisor.nombreComercial', entre(emisor.nombreComercial, 255), 'El nombre comercial admite de 1 a 255 caracteres.'],
    ['emisor.codigoDeEstablecimiento', Number.isInteger(codigo) && codigo > 0, 'Falta el código de establecimiento.'],
    ...reglasDeDireccion('emisor.direccion', emisor.direccion),
  ]);
}

const IDENTIFICACION_VALIDA: Readonly<Record<ReceptorDeDocumento['clase'], (id: string) => boolean>> = {
  nit: (id) => id !== 'CF' && esNitValido(id),
  cui: esDpiValido,
  cf: (id) => id === 'CF',
};

export function problemasDelReceptor(receptor: ReceptorDeDocumento): ProblemaDeDocumento[] {
  const valida = IDENTIFICACION_VALIDA[receptor.clase](receptor.identificacion);
  return revisar('receptor_no_valido', [
    ['receptor.identificacion', valida, 'El NIT o CUI del cliente no es válido.'],
    ['receptor.nombre', entre(receptor.nombre, 255), 'El nombre del cliente admite de 1 a 255 caracteres.'],
    ...(receptor.direccion ? reglasDeDireccion('receptor.direccion', receptor.direccion) : []),
  ]);
}

const esMonto = (centavos: number) => Number.isSafeInteger(centavos) && centavos >= 0;

/**
 * Cantidad × precio, menos el descuento, tiene que dar lo cobrado salvo el redondeo: menos de un centavo. Más es un
 * error del módulo que emite y ajustar el precio unitario lo escondería. Lo mal formado lo señalan otras reglas.
 */
function daLoCobrado({ cantidad, precioUnitario, descuentoCentavos, totalCentavos }: LineaDeDocumento): boolean {
  const [unidades, precio] = [aEscala(cantidad, 10), aEscala(precioUnitario, 10)];
  if (unidades === null || precio === null || !esMonto(descuentoCentavos) || !esMonto(totalCentavos)) return true;
  const centavo = potencia(18);
  const diferencia = unidades * precio - BigInt(totalCentavos + descuentoCentavos) * centavo;
  return diferencia < centavo && -diferencia < centavo;
}

export function problemasDeLaLinea(linea: LineaDeDocumento, indice: number): ProblemaDeDocumento[] {
  const campo = `lineas.${indice}`;
  const exportacion = linea.claseFiscal === 'exportacion';
  return [
    ...revisar('documento_no_valido', [
      [`${campo}.descripcion`, entre(linea.descripcion, 10_000), 'Falta la descripción.'],
      [`${campo}.unidad`, entre(linea.unidad, 3), 'La unidad de medida admite hasta 3 caracteres.'],
      [`${campo}.cantidad`, (aEscala(linea.cantidad, 10) ?? 0n) > 0n, 'La cantidad debe ser mayor que cero.'],
      [`${campo}.precioUnitario`, aEscala(linea.precioUnitario, 10) !== null, 'El precio no es válido.'],
      [`${campo}.totalCentavos`, esMonto(linea.totalCentavos), 'El total de la línea no es válido.'],
      [`${campo}.descuentoCentavos`, esMonto(linea.descuentoCentavos), 'El descuento no es válido.'],
      [`${campo}.totalCentavos`, daLoCobrado(linea), 'Cantidad por precio no da el total de la línea.'],
    ]),
    ...revisar('linea_no_facturable', [
      [`${campo}.claseFiscal`, !exportacion, 'Las exportaciones todavía no se pueden facturar aquí.'],
    ]),
  ];
}
