/** «Me llegó» con Contabilidad (ME-LLEGO, B4): la empresa armada, la cuenta del rol nuevo y los pasos comunes. */
import { bien, cuerpoDeLiga, RUTA_LIGAS } from './escenario-de-ligas.js';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { consultar, HOY, nitValido, registrarProveedor } from './escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
  type NombreDeCuenta,
} from './escenario-de-hechos-de-inventarios.js';
import { crearArticulo, salida } from './escenario-de-kardex.js';
import { anotar, PERMISOS_POR_FACTURAR } from './escenario-de-por-facturar.js';
import { lineaDeInventario, registrarDocumento, type EscenarioDeRecepciones } from './escenario-de-recepciones.js';
import { crearUsuarioConPermisos } from './escenarios.js';

type Partes = Pick<EscenarioDeContabilidadPorFacturar, 'h' | 'e' | 'nit' | 'otraPersona'>;
/** De un artículo ya usado, o con otra fecha que la de hoy. */
type Llegada = { articulo?: string; fecha?: string };
type Documento = Awaited<ReturnType<typeof registrarDocumento>>;

export class EscenarioDeContabilidadPorFacturar {
  private porFacturar = '';

  readonly h: EscenarioDeHechosDeInventarios;
  readonly e: EscenarioDeRecepciones;
  readonly nit: string;
  /** Quien da de baja no es quien anotó. */
  readonly otraPersona: ClienteApi;

  private constructor(partes: Partes) {
    ({ h: this.h, e: this.e, nit: this.nit, otraPersona: this.otraPersona } = partes);
  }

  static async preparar(
    entorno: EntornoApi,
    { nombre = 'hechosporfacturar', otrosModulos = [] as string[] } = {},
  ): Promise<EscenarioDeContabilidadPorFacturar> {
    const h = await prepararHechosDeInventarios(entorno, nombre, {
      modulosExtra: ['bancos', 'cuentas-por-pagar', ...otrosModulos],
    });
    const nit = nitValido('7700123');
    const proveedor = await registrarProveedor(h.e.cuenta, 'Agroquímicos Zapata', {
      confirmarDuplicado: true,
      nit,
      secciones: { 'libro-de-compras': { regimenIva: 'general', regimenIsr: 'utilidades' } },
    });
    await bien(enlazar(h.propietario, 'consumo_sin_concepto', { cuentaId: h.cuentas.gasto }));
    const permisos = [...PERMISOS_POR_FACTURAR, 'inventarios.bodegas.ver', 'inventarios.bodegas.ver-todas'];
    const otraPersona = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
      nombres: 'Contadora',
      apellidos: 'Revisa',
      permisos: [...permisos, 'inventarios.costos.ver'],
    });
    return new EscenarioDeContabilidadPorFacturar({ h, e: { ...h.e, ...proveedor }, nit, otraPersona });
  }

  /** Crea la cuenta de pasivo y la enlaza al rol nuevo. */
  async enlazarPorFacturar(): Promise<void> {
    const { propietario } = this.h;
    const mayor = { codigo: '2', nombre: 'Pasivo', esDeDetalle: false, naturaleza: 'acreedora', tipo: 'balance' };
    await bien(propietario.post('/api/contabilidad/cuentas', mayor));
    const cuenta = await bien(
      propietario.post('/api/contabilidad/cuentas', {
        ...{ ...mayor, codigo: '2.1', nombre: 'Mercadería por facturar', esDeDetalle: true },
        ...{ rubro: 'proveedores', claseDeFlujo: 'operacion' },
      }),
    );
    this.porFacturar = cuenta.id as string;
    await bien(enlazar(propietario, 'mercaderia_recibida_por_facturar', { cuentaId: this.porFacturar }));
  }

  /** Debe menos Haber de la cuenta del rol nuevo, en centavos. */
  async deuda(): Promise<number> {
    const [fila] = await consultar<{ saldo: string }>(
      `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
         from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
        where l.cuenta_id = $1 and p.estado = 'contabilizada'`,
      [this.porFacturar],
    );
    return Number(fila!.saldo);
  }

  /** Lo que cambió cada cuenta (y, al final, lo por facturar) al hacer `trabajo`, en centavos. */
  async cambios(cuentas: NombreDeCuenta[], trabajo: () => Promise<unknown>): Promise<number[]> {
    const antes = await this.deuda();
    const deLasCuentas = await this.h.cambios(cuentas, trabajo);
    return [...deLasCuentas, (await this.deuda()) - antes];
  }

  /** Una entrada sin factura; por omisión, 40 unidades de un artículo nuevo a Q11,200.00 con IVA (Q10,000.00). */
  async llego(monto = '11200.00', cantidad = '40', { articulo, fecha = HOY }: Llegada = {}) {
    const articuloId = articulo ?? (await crearArticulo(this.h.propietario, this.e.referencias));
    const entrada = await anotar(this.e, [{ articuloId, cantidad, monto }], { fecha });
    return { articuloId, entrada, movimientoId: entrada.porFacturar[0].movimientoId as string };
  }

  sacar(articuloId: string, cantidad: string, fecha = HOY) {
    const renglones = [{ articuloId, cantidad }];
    return bien(salida(this.h.propietario, this.e, { bodegaId: this.e.bodegaId, fecha, renglones }));
  }

  /** Registra la factura de 40 unidades y la liga a la entrada. */
  async ligar(movimientoId: string, total: string) {
    const lineas = [lineaDeInventario(this.e, total)];
    const factura = await registrarDocumento(this.e, { nitEmisor: this.nit, lineas });
    return { factura, ...(await this.ligarLaFactura(movimientoId, factura)) };
  }

  ligarLaFactura(movimientoId: string, factura: Documento) {
    const datos = { movimientoId, cantidad: '40', motivo: 'Así vino' };
    const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos);
    return bien(this.h.propietario.post(`${RUTA_LIGAS}?ensayo=false`, cuerpo));
  }
}
