import pg from 'pg';
import { expect, vi } from 'vitest';
import { configuracion } from '../../configuracion.js';
import { ReglaDeNegocioInfringida } from '../../modulos/core/compartido/dominio/errores.js';
import '../../modulos/core/contratos/cuentas-por-pagar.contratos.js';
import '../../modulos/core/contratos/libro-de-compras.contratos.js';
import type { DocumentoParaDestino } from '../../modulos/core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../modulos/core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { EntornoApi } from './entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';
import {
  CODIGOS_DTE_DE_LA_FAMILIA,
  type TipoDeDocumento,
} from '../../modulos/libro-de-compras/dominio/tipos-de-documento.js';

export const RUTA_DOCUMENTOS = '/api/libro-de-compras/documentos';
export const NIT_DE_LA_EMPRESA = '12345679';
export const NIT_DEL_PROVEEDOR = '576937K';
const CLAVE = 'libro-de-compras';

/** La fecha de hoy en Guatemala, como la ve el servidor. */
export const HOY = new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' });

/** El primer día del mes que queda `meses` después del de hoy (puede ser negativo): `aaaa-mm-01`. */
export function primerDiaDelMes(meses: number): string {
  const indice = Number(HOY.slice(0, 4)) * 12 + (Number(HOY.slice(5, 7)) - 1) + meses;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}-01`;
}

export class DestinoRechaza extends ReglaDeNegocioInfringida {
  readonly codigo = 'destino_rechaza';
}

/** El destino falso: sustituye a Cuentas por pagar para probar Libro de compras sin sus reglas. */
export interface DestinoFalso {
  recibidos: DocumentoParaDestino[];
  rechazar: boolean;
  instalado: boolean;
  /** Los avisos `documento_por_anular` y `documento_por_eliminar` que recibió, en orden. */
  avisosDeBaja: Array<{ aviso: 'anular' | 'eliminar'; documentoId: string; motivo?: string }>;
  /** El `origen` de cada aviso de baja que recibió, para comprobar que Libro de compras lo manda. */
  origenesDeBaja: Array<string | undefined>;
  /** Rechaza las bajas (anular y eliminar) lanzando su error, como un destino que ya pagó el documento. */
  rechazarBajas: boolean;
}

function escucharBajas(destino: DestinoFalso): void {
  const registrar = (
    aviso: 'anular' | 'eliminar',
    datos: { documentoId: string; motivo?: string; origen?: string },
  ) => {
    destino.origenesDeBaja.push(datos.origen);
    if (datos.origen === 'cuentas-por-pagar') return;
    const { documentoId, motivo } = datos;
    destino.avisosDeBaja.push({ aviso, documentoId, motivo });
    if (destino.rechazarBajas) throw new DestinoRechaza('El destino no acepta la baja del documento.');
  };
  mediador.escuchar('cuentas-por-pagar', 'libro-de-compras.documento_por_anular', async (datos) =>
    registrar('anular', datos),
  );
  mediador.escuchar('cuentas-por-pagar', 'libro-de-compras.documento_por_eliminar', async (datos) =>
    registrar('eliminar', datos),
  );
}

/** El método real, tomado una vez: instalar el doble dos veces en el mismo archivo no lo envuelve a sí mismo. */
const ACTIVOS_PARA_REAL = ModulosActivosDeLaCuentaEnRegistro.prototype.activosPara;

/**
 * Cambia a Cuentas por pagar por un doble: retira lo que el módulo real registró, atiende `recibir_documento` y escucha
 * los avisos de baja a su manera, y hace que el módulo figure como activo.
 */
export function instalarDestinoFalso(): DestinoFalso {
  mediador.retirarManejadoresDe('cuentas-por-pagar');
  const destino: DestinoFalso = {
    recibidos: [],
    rechazar: false,
    instalado: true,
    avisosDeBaja: [],
    origenesDeBaja: [],
    rechazarBajas: false,
  };
  escucharBajas(destino);
  mediador.atender('cuentas-por-pagar', 'cuentas-por-pagar.recibir_documento', async (documento) => {
    destino.recibidos.push(documento);
    if (destino.rechazar) throw new DestinoRechaza('El destino rechazó el documento.');
    return { avisos: [] };
  });
  vi.spyOn(ModulosActivosDeLaCuentaEnRegistro.prototype, 'activosPara').mockImplementation(async function (
    this: ModulosActivosDeLaCuentaEnRegistro,
    cuentaId: string,
  ) {
    const activos = new Set(await ACTIVOS_PARA_REAL.call(this, cuentaId));
    if (destino.instalado) activos.add('cuentas-por-pagar');
    return activos;
  });
  return destino;
}

/** Consulta como propietario de la base (sin seguridad por filas), para comprobar lo guardado. */
export async function consultar<Fila extends object>(sql: string, parametros: unknown[] = []): Promise<Fila[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    return (await conexion.query<Fila>(sql, parametros)).rows;
  } finally {
    await conexion.end();
  }
}

export interface EscenarioDeDocumentos {
  cuenta: CuentaDePrueba;
  proveedorId: string;
  terceroId: string;
  conceptoId: string;
  combustibleId: string;
}

/** Cambia la sección fiscal de la empresa (régimen y agente de retención) por el formulario de Empresas. */
export async function configurarEmpresa(cuenta: CuentaDePrueba, seccion: Record<string, unknown> = {}) {
  const respuesta = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}`, {
    nombre: 'Rancho fiscal',
    nit: NIT_DE_LA_EMPRESA,
    secciones: { [CLAVE]: { tipoDePersona: 'juridica', regimenIva: 'general', ...seccion } },
  });
  expect(respuesta.estado).toBe(200);
}

/** Registra un proveedor con su papel y, si se pide, su sección fiscal; devuelve su id de proveedor y de tercero. */
export async function registrarProveedor(cuenta: CuentaDePrueba, nombre: string, extra: Record<string, unknown> = {}) {
  const tercero = await cuenta.propietario.post('/api/terceros', {
    tipo: 'juridica',
    razonSocial: nombre,
    papel: { tipo: 'proveedor' },
    ...extra,
  });
  expect(tercero.estado).toBe(201);
  const ficha = await cuenta.propietario.get(`/api/terceros/${tercero.cuerpo.id}`);
  return { terceroId: tercero.cuerpo.id as string, proveedorId: ficha.cuerpo.proveedor.id as string };
}

/**
 * Da de alta una cuenta con Terceros y Libro de compras (u otros `modulos`), su empresa con NIT, un proveedor sin NIT,
 * un concepto y un combustible.
 */
export async function prepararEscenario(
  entorno: EntornoApi,
  usuario: string,
  modulos: string[] = ['terceros', CLAVE],
): Promise<EscenarioDeDocumentos> {
  const cuenta = await darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos });
  await configurarEmpresa(cuenta);
  const { proveedorId, terceroId } = await registrarProveedor(cuenta, 'Veterinaria El Quiroa');
  const concepto = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    nombre: 'Medicinas',
    tipoPorOmision: 'bien',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    activo: true,
  });
  const combustible = await cuenta.propietario.post('/api/libro-de-compras/combustibles', {
    nombre: 'Diésel',
    activo: true,
  });
  return { cuenta, proveedorId, terceroId, conceptoId: concepto.cuerpo.id, combustibleId: combustible.cuerpo.id };
}

let consecutivo = 0;

/**
 * Un documento de compra válido (factura general con una línea de Q1,120.00 con IVA); `cambios` lo ajusta. Con FEL
 * lleva el primer código de la SAT de su familia, salvo que `cambios` diga otro; si `cambios` trae `tipoDte` sin
 * `tipo`, la familia se deduce del código.
 */
export function documentoDePrueba(escenario: EscenarioDeDocumentos, cambios: Record<string, unknown> = {}) {
  consecutivo += 1;
  const documento: Record<string, unknown> = {
    tipo: 'factura',
    proveedorId: escenario.proveedorId,
    destino: 'cuentas-por-pagar',
    nitEmisor: NIT_DEL_PROVEEDOR,
    serie: 'A',
    numero: String(consecutivo),
    autorizacionFel: crypto.randomUUID(),
    fechaEmision: HOY,
    fechaRecepcion: HOY,
    lineas: [{ conceptoId: escenario.conceptoId, total: '1120.00' }],
    // Se guarda con la primera factura del proveedor; los demás documentos usan lo guardado.
    datosFiscalesDelProveedor: { regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
    ...cambios,
  };
  if (cambios.tipoDte && !('tipo' in cambios)) delete documento.tipo;
  if (documento.tipoDte !== undefined || !documento.autorizacionFel) return documento;
  const familia = (documento.tipo ?? 'factura') as TipoDeDocumento;
  return { ...documento, tipoDte: CODIGOS_DTE_DE_LA_FAMILIA[familia][0] };
}

/** Un NIT válido (dígito verificador de módulo 11) para el cuerpo dado, para no repetir NIT entre proveedores. */
export function nitValido(cuerpo: string): string {
  const suma = [...cuerpo].reduce(
    (total, digito, posicion) => total + Number(digito) * (cuerpo.length + 1 - posicion),
    0,
  );
  const verificador = (11 - (suma % 11)) % 11;
  return cuerpo + (verificador === 10 ? 'K' : String(verificador));
}

/** La fecha de hoy menos `dias` días (`AAAA-MM-DD`). */
export function haceDias(dias: number, desde: string = HOY): string {
  return new Date(new Date(`${desde}T00:00:00Z`).getTime() - dias * 86_400_000).toISOString().slice(0, 10);
}

/** `dias`, sin pasar del 1 de enero: para que `haceDias` no salga del ejercicio en curso. */
export function diasDelEjercicio(dias: number): number {
  const desdeEnero = (Date.parse(HOY) - Date.parse(`${HOY.slice(0, 4)}-01-01`)) / 86_400_000;
  return Math.min(dias, desdeEnero);
}
