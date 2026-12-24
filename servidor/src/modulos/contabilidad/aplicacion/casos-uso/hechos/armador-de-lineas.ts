import { HechoIncompleto, FaltaEnlace } from '../../../dominio/hechos/errores-de-hechos.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { LineaSinNumerar } from '../../../dominio/partida-automatica.js';
import type { DatosDeProveedor, ProveedoresParaPartidas, ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';

/** La llave del enlace: la de la línea o, en `proveedores`, la categoría del proveedor (sin ella, el enlace general). */
function llaveDe(linea: LineaPlanificada, proveedor: DatosDeProveedor | undefined): string | null {
  if (linea.llave !== undefined) return linea.llave;
  return linea.rol === 'proveedores' ? (proveedor?.categoriaId ?? null) : null;
}

const tieneMonto = (linea: LineaPlanificada) => linea.debe > 0 || linea.haber > 0;

type CuentaHallada = { cuentaId: string; rol: LineaSinNumerar['rol']; llave: string | null };

/** Lo que guarda una línea cuya cuenta ya se conocía. */
function funcionConocida(linea: LineaPlanificada, llave: string | null): Pick<CuentaHallada, 'rol' | 'llave'> {
  if (linea.funcion === undefined) return { rol: linea.rol, llave };
  return linea.funcion ?? { rol: null, llave: null };
}

/**
 * Convierte las líneas por rol de una regla en líneas con su cuenta: busca el enlace de cada rol (con su llave, o el
 * general), la alternativa si el rol es opcional y no está enlazado, y el tercero del proveedor. Las líneas de monto
 * cero se descartan antes de buscar su cuenta.
 * @throws FaltaEnlace si un rol sin alternativa no tiene cuenta; HechoIncompleto si el proveedor ya no existe.
 */
export class ArmadorDeLineas {
  private readonly cuentas = new Map<string, string | null>();

  constructor(
    private readonly enlaces: ResolutorDeEnlaces,
    private readonly proveedores: ProveedoresParaPartidas,
  ) {}

  /** La cuenta que tocaría a una línea, sin armarla. @throws FaltaEnlace */
  async cuentaDeLinea(linea: LineaPlanificada): Promise<string> {
    return (await this.cuentaDe(linea, llaveDe(linea, undefined))).cuentaId;
  }

  async armar(lineas: readonly LineaPlanificada[]): Promise<LineaSinNumerar[]> {
    const conMonto = lineas.filter(tieneMonto);
    const ids = [...new Set(conMonto.map(({ proveedorId }) => proveedorId).filter((id): id is string => !!id))];
    const proveedores = ids.length > 0 ? await this.proveedores.de(ids) : new Map<string, DatosDeProveedor>();
    const armadas: LineaSinNumerar[] = [];
    for (const linea of conMonto) armadas.push(await this.armarUna(linea, proveedores));
    return armadas;
  }

  private async armarUna(
    linea: LineaPlanificada,
    proveedores: ReadonlyMap<string, DatosDeProveedor>,
  ): Promise<LineaSinNumerar> {
    const proveedor = this.proveedorDe(linea, proveedores);
    const hallada = await this.cuentaDe(linea, llaveDe(linea, proveedor));
    return lineaSinNumerar(linea, {
      ...hallada,
      terceroId: proveedor?.terceroId ?? linea.terceroId ?? null,
    });
  }

  private proveedorDe(
    linea: LineaPlanificada,
    proveedores: ReadonlyMap<string, DatosDeProveedor>,
  ): DatosDeProveedor | undefined {
    if (!linea.proveedorId) return undefined;
    const proveedor = proveedores.get(linea.proveedorId);
    if (!proveedor) throw new HechoIncompleto('el evento', 'proveedor (ya no existe)');
    return proveedor;
  }

  /**
   * Busca el enlace de la línea y, si no existe, el de su alternativa (el rol opcional que cae al costo). Devuelve
   * también el rol y la llave que respondieron.
   */
  private async cuentaDe(linea: LineaPlanificada, llave: string | null): Promise<CuentaHallada> {
    if (linea.cuentaId) return { cuentaId: linea.cuentaId, ...funcionConocida(linea, llave) };
    const propia = await this.buscar(linea, llave);
    if (propia) return { cuentaId: propia, rol: linea.rol, llave };
    const { alternativa } = linea;
    if (!alternativa) throw new FaltaEnlace(linea.rol, llave);
    const suya = alternativa.llave ?? null;
    const respaldo = await this.buscar(alternativa, suya);
    if (respaldo) return { cuentaId: respaldo, rol: alternativa.rol, llave: suya };
    throw new FaltaEnlace(alternativa.rol, suya);
  }

  private async buscar(
    { rol, soloLlavePropia = false }: Pick<LineaPlanificada, 'rol' | 'soloLlavePropia'>,
    llave: string | null,
  ): Promise<string | null> {
    const clave = `${rol}|${llave ?? ''}|${soloLlavePropia}`;
    if (!this.cuentas.has(clave)) this.cuentas.set(clave, await this.enlaces.cuentaDe(rol, llave, soloLlavePropia));
    return this.cuentas.get(clave) ?? null;
  }
}

function lineaSinNumerar(
  linea: LineaPlanificada,
  datos: CuentaHallada & { terceroId: string | null },
): LineaSinNumerar {
  return {
    ...datos,
    debe: linea.debe,
    haber: linea.haber,
    descripcion: linea.descripcion ?? null,
    localidadId: linea.localidadId ?? null,
    departamentoId: linea.departamentoId ?? null,
    cuentaBancariaId: linea.cuentaBancariaId ?? null,
    activoId: null,
    documentoId: linea.documentoId ?? null,
    ...reservaDe(linea),
  };
}

/** Las columnas de la lectura reservada de la línea (P-14); sin reserva, las dos van nulas. */
const reservaDe = ({ reserva }: LineaPlanificada) => ({
  permisoDeLectura: reserva?.permiso ?? null,
  referenciaReservada: reserva?.referencia ?? null,
});
