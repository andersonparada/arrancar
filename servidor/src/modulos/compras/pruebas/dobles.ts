import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { OrdenDto, SolicitudDeOrden } from '../aplicacion/dto/orden.dto.js';
import type { DependenciasDeEnvio } from '../aplicacion/casos-uso/ordenes/dependencias.js';
import type { CatalogoDeCompras } from '../aplicacion/puertos/catalogo-de-compras.js';
import type { ConsultasOrdenes } from '../aplicacion/puertos/consultas-ordenes.js';
import type { CierreDeLineas, RepositorioOrdenes } from '../aplicacion/puertos/repositorio-ordenes.js';
import type { LineaDeOrden } from '../dominio/linea-de-orden.js';
import { deDiezmilesimas } from '../dominio/cantidades.js';
import { pendienteDe, type ReferenciasDeRecepciones } from '../dominio/lo-recibido.js';
import { accionesDe, type Orden } from '../dominio/orden.js';

export class OrdenesEnMemoria implements RepositorioOrdenes, ConsultasOrdenes {
  readonly ordenes = new Map<string, Orden>();
  readonly lineas = new Map<string, readonly LineaDeOrden[]>();
  readonly fotos: OrdenDto[] = [];

  async bloquear(id: string) {
    return this.ordenes.get(id) ?? null;
  }
  async agregar(orden: Orden) {
    this.ordenes.set(orden.id.valor, orden);
  }
  async guardar(orden: Orden) {
    this.ordenes.set(orden.id.valor, orden);
  }
  async eliminar(id: string) {
    this.ordenes.delete(id);
  }
  async reemplazarLineas(ordenId: string, lineas: readonly LineaDeOrden[]) {
    this.lineas.set(ordenId, lineas);
  }
  recibos: ReferenciasDeRecepciones = { lineas: new Set(), vigentes: false };
  /** Lo que ha llegado de cada línea, por su id. */
  readonly recibido = new Map<string, string>();
  cierres: CierreDeLineas[] = [];
  async referenciasDeRecepciones() {
    return this.recibos;
  }
  async cerrarLineas(cierre: CierreDeLineas) {
    this.cierres.push(cierre);
  }
  async fotografiar(orden: OrdenDto) {
    this.fotos.push(orden);
  }
  async listar() {
    return [];
  }
  async versiones() {
    return [];
  }

  async obtener(id: string): Promise<OrdenDto | null> {
    const orden = this.ordenes.get(id)?.instantanea();
    if (!orden) return null;
    const lineas = (this.lineas.get(id) ?? []).map((linea) => lineaLeida(linea, this.recibido.get(linea.id) ?? '0'));
    return {
      ...orden,
      id,
      proveedorNombre: 'Agro',
      proveedorNit: null,
      acciones: accionesDe({ ...orden, conRecepciones: this.recibos.vigentes }),
      productos: '',
      avance: null,
      totalConIva: deCentavos(orden.totalConIva),
      totalEnQuetzales: deCentavos(orden.totalEnQuetzales),
      enviadaEn: orden.enviadaEn?.toISOString() ?? null,
      cierre: null,
      anulacion: null,
      lineas,
    };
  }
}

function lineaLeida({ total, costo, ...linea }: LineaDeOrden, recibida: string) {
  return {
    ...linea,
    unidadNombre: null,
    total: deCentavos(total),
    costo: deCentavos(costo),
    recibida,
    facturada: '0',
    pendiente: deDiezmilesimas(pendienteDe({ ...linea, recibida })),
  };
}

/** Un catálogo donde todo existe; `inactivos` son los ids que ya no se pueden elegir. */
export class CatalogoEnMemoria implements CatalogoDeCompras {
  readonly inactivos = new Set<string>();
  usaLocalidades = false;

  async proveedor(id: string) {
    return { activo: !this.inactivos.has(id) };
  }
  private activos = async (ids: readonly string[]) => new Set(ids.filter((id) => !this.inactivos.has(id)));
  conceptosActivos = this.activos;
  articulosActivos = this.activos;
  unidadesActivas = this.activos;
  async localidadExiste() {
    return true;
  }
  async departamentoExiste() {
    return true;
  }
  async empresaUsaLocalidades() {
    return this.usaLocalidades;
  }
}

const LINEA: SolicitudDeOrden['lineas'][number] = {
  tipo: 'bien',
  destinoDelCosto: 'gasto',
  conceptoId: 'concepto',
  descripcion: 'Abono',
  articuloId: null,
  unidadId: null,
  cantidad: '10',
  precioUnitario: '112',
  montoEstimado: null,
  precioConIva: true,
  exento: false,
  combustible: null,
};

const SOLICITUD: SolicitudDeOrden = {
  proveedorId: 'proveedor',
  fecha: '2027-03-10',
  fechaEsperada: null,
  localidadId: null,
  departamentoId: null,
  moneda: 'GTQ',
  tipoDeCambioPactado: null,
  condiciones: null,
  observaciones: null,
  lineas: [LINEA],
};

/** Sin facturas ligadas no hay nada que proteger. */
const SIN_NADA_FACTURADO = { tomar: async () => async () => {} };

/** Empresa y proveedor del régimen general. */
const estimacion: DependenciasDeEnvio['estimacion'] = {
  consultar: async () => ({
    regimenDeLaEmpresa: 'general',
    empresaConCredito: true,
    regimenDelProveedor: 'general',
    tasaDeIva: 1200,
    combustibles: [],
  }),
};

const solicitudCon = (cambios: Partial<SolicitudDeOrden> = {}): SolicitudDeOrden => ({ ...SOLICITUD, ...cambios });

const relojes = () => ({ reloj: new RelojFijo('2027-03-10'), ahora: () => new Date('2027-03-10T12:00:00Z') });

type DependenciasDePrueba = DependenciasDeEnvio & {
  bandeja: { cancelarPendientesDe: (_: unknown, _origen: unknown, motivo: string) => Promise<number> };
  loFacturado: typeof SIN_NADA_FACTURADO;
};

export function escenarioDeOrdenes(modulos: string[] = ['terceros', 'libro-de-compras', 'compras']) {
  const memoria = new OrdenesEnMemoria();
  const catalogo = new CatalogoEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const monedas = { extranjeras: [] as string[], tipo: '7.5' };
  const cancelados: string[] = [];
  const bandeja = {
    cancelarPendientesDe: async (_: unknown, _origen: unknown, motivo: string) => cancelados.push(motivo),
  };
  const dependencias: DependenciasDePrueba = {
    bandeja,
    loFacturado: SIN_NADA_FACTURADO,
    ...relojes(),
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    ...{ repositorio: memoria, consultas: memoria, catalogo, auditoria, estimacion },
    correlativos: new CorrelativosEnMemoria(),
    modulosActivos: { activosPara: async () => new Set(modulos) },
    monedas: { disponibles: async () => monedas.extranjeras, tipoOficial: async () => monedas.tipo },
  };
  const operador = operadorDePrueba();
  return { operador, dependencias, memoria, catalogo, auditoria, monedas, solicitud: solicitudCon, cancelados };
}
