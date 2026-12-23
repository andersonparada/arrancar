import { Readable } from 'node:stream';
import type {
  DocumentoAbierto,
  DocumentoGuardado,
  DocumentoRevisado,
  DocumentosProtegidos,
} from '../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  CambioDeMonto,
  ConsultasDeRetenciones,
  DatosDeBajaGuardada,
  FiltroDeConstancias,
  FiltroDeRetenciones,
  LectorDeConfiguracionDeRetenciones,
  LectorDelMesDeAplicacion,
  RepositorioDeConstancias,
  RepositorioDeRetenciones,
} from '../aplicacion/puertos/puertos-de-retenciones.js';
import type { ConstanciaRecibida } from '../dominio/retenciones/constancia-recibida.js';
import { configuracionDeRetenciones } from '../dominio/retenciones/configuracion-de-retenciones.js';
import type { ReglasDelMes } from '../dominio/retenciones/mes-de-aplicacion.js';
import type { ImpuestoRetenido, ReglaDeRetencion } from '../dominio/retenciones/reglas-de-retencion.js';
import type { RetencionRecibida } from '../dominio/retenciones/retencion-recibida.js';

/** Los valores de Libro de compras por omisión, tal como los lee la configuración real. */
const VALORES_POR_OMISION: Record<string, number> = {
  'libro-de-compras.retenciones_iva.exportador_agropecuario': 65,
  'libro-de-compras.retenciones_iva.exportador': 15,
  'libro-de-compras.retenciones_iva.contribuyente_especial': 15,
  'libro-de-compras.retenciones_iva.otro_agente': 15,
  'libro-de-compras.retenciones_iva.sector_publico': 25,
  'libro-de-compras.retenciones_iva.pequeno_contribuyente': 5,
  'libro-de-compras.retenciones_iva.minimo': 2500,
  'libro-de-compras.retenciones_iva.minimo_sector_publico': 30000,
  'libro-de-compras.retenciones_iva.umbral_pequeno_contribuyente': 2500,
  'libro-de-compras.retenciones_isr.tasa_primer_tramo': 5,
  'libro-de-compras.retenciones_isr.limite_primer_tramo': 30000,
  'libro-de-compras.retenciones_isr.tasa_excedente': 7,
  'libro-de-compras.retenciones_isr.factura_especial': 5,
  'libro-de-compras.retenciones_isr.minimo': 2500,
};

/** Las tasas y mínimos de las retenciones como en la instalación recién hecha, ya en centésimas y centavos. */
export const configuracionPorOmision = () => configuracionDeRetenciones((clave) => VALORES_POR_OMISION[clave]!);

/** Las tasas y mínimos de las retenciones, fijas como en la instalación recién hecha. */
export class ConfiguracionDeRetencionesEnMemoria implements LectorDeConfiguracionDeRetenciones {
  async paraEmpresa(_operador: Operador) {
    return configuracionPorOmision();
  }
}

/** La opción de la empresa sobre el mes de aplicación; cada prueba pone la que prueba. */
export class MesDeAplicacionEnMemoria implements LectorDelMesDeAplicacion {
  reglas: ReglasDelMes = { privados: 'constancia', sectorPublico: 'constancia' };

  async paraEmpresa(_operador: Operador) {
    return { ...this.reglas };
  }
}

/** Las retenciones en memoria, con las mismas reglas de lectura que el repositorio de PostgreSQL. */
export class RepositorioDeRetencionesEnMemoria implements RepositorioDeRetenciones {
  readonly guardadas = new Map<string, RetencionRecibida>();
  readonly descontadasAlIngresar = new Set<string>();

  async agregar(retenciones: readonly RetencionRecibida[]) {
    for (const retencion of retenciones) this.guardadas.set(retencion.id, { ...retencion });
  }

  async buscar(retencionId: string) {
    return this.copia(this.guardadas.get(retencionId));
  }

  async buscarVarias(ids: readonly string[]) {
    return ids.flatMap((id) => this.copia(this.guardadas.get(id)) ?? []);
  }

  async delDocumento(documentoId: string) {
    return this.todas().filter((retencion) => retencion.documentoId === documentoId);
  }

  async deLaConstancia(constanciaId: string) {
    return this.todas().filter((retencion) => retencion.constanciaId === constanciaId);
  }

  async existeVigenteConLaRegla(documentoId: string, regla: ReglaDeRetencion) {
    return this.todas().some((r) => r.documentoId === documentoId && r.regla === regla && r.estado === 'vigente');
  }

  async vigentesDelCliente(clienteId: string, documentoIds: readonly string[]) {
    return this.todas().filter(
      (r) =>
        r.clienteId === clienteId &&
        r.estado === 'vigente' &&
        r.descontadaEn === null &&
        (documentoIds.length === 0 || (r.documentoId !== null && documentoIds.includes(r.documentoId))),
    );
  }

  async seDescontoAlIngresar(retencionId: string) {
    return this.descontadasAlIngresar.has(retencionId);
  }

  async cambiarMonto(retencionId: string, cambio: CambioDeMonto) {
    Object.assign(this.guardadas.get(retencionId)!, cambio);
  }

  async anular(retencionId: string, _baja: DatosDeBajaGuardada) {
    this.guardadas.get(retencionId)!.estado = 'anulada';
  }

  async cambiarPeriodo(retencionId: string, periodo: string) {
    this.guardadas.get(retencionId)!.periodoDeAplicacion = periodo;
  }

  async ponerConstancia(retencionId: string, datos: { constanciaId: string; periodo: string }) {
    Object.assign(this.guardadas.get(retencionId)!, {
      constanciaId: datos.constanciaId,
      periodoDeAplicacion: datos.periodo,
    });
  }

  async soltarDeLaConstancia(constanciaId: string) {
    for (const retencion of this.guardadas.values()) {
      if (retencion.constanciaId === constanciaId) retencion.constanciaId = null;
    }
  }

  async marcarDescontada(retencionId: string, descuento: { cobroId: string; fecha: string } | null) {
    Object.assign(this.guardadas.get(retencionId)!, {
      descontadaEn: descuento?.fecha ?? null,
      cobroId: descuento?.cobroId ?? null,
    });
  }

  async eliminarDelDocumento(documentoId: string) {
    for (const retencion of [...this.guardadas.values()]) {
      if (retencion.documentoId === documentoId) this.guardadas.delete(retencion.id);
    }
  }

  /** Todas las guardadas, de la más antigua a la más reciente, como copias. */
  todas(): RetencionRecibida[] {
    return [...this.guardadas.values()].map((retencion) => ({ ...retencion }));
  }

  private copia(retencion: RetencionRecibida | undefined) {
    return retencion ? { ...retencion } : null;
  }
}

/** Las constancias en memoria. */
export class RepositorioDeConstanciasEnMemoria implements RepositorioDeConstancias {
  readonly guardadas = new Map<string, ConstanciaRecibida>();

  async agregar(constancia: ConstanciaRecibida) {
    this.guardadas.set(constancia.id, { ...constancia });
  }

  async buscar(constanciaId: string) {
    const constancia = this.guardadas.get(constanciaId);
    return constancia ? { ...constancia } : null;
  }

  async existeVigente(datos: { clienteId: string; impuesto: ImpuestoRetenido; numero: string }) {
    return [...this.guardadas.values()].some(
      (c) =>
        c.estado === 'vigente' &&
        c.clienteId === datos.clienteId &&
        c.impuesto === datos.impuesto &&
        c.numero === datos.numero,
    );
  }

  async anular(constanciaId: string, _baja: DatosDeBajaGuardada) {
    this.guardadas.get(constanciaId)!.estado = 'anulada';
  }

  async ponerArchivo(constanciaId: string, archivoId: string) {
    this.guardadas.get(constanciaId)!.archivoId = archivoId;
  }

  async eliminarLasDelDocumento(constanciaIds: readonly string[]) {
    for (const id of constanciaIds) this.guardadas.delete(id);
  }
}

/** Las listas y el archivo de las constancias, leídos de los repositorios en memoria. */
export class ConsultasDeRetencionesEnMemoria implements ConsultasDeRetenciones {
  constructor(
    private readonly retenciones: RepositorioDeRetencionesEnMemoria,
    private readonly constancias: RepositorioDeConstanciasEnMemoria,
  ) {}

  async listar(filtro: FiltroDeRetenciones) {
    const estado = filtro.estado ?? 'vigente';
    return this.retenciones
      .todas()
      .filter((r) => (estado === 'todos' ? true : r.estado === (estado === 'anulada' ? 'anulada' : 'vigente')))
      .filter((r) => !filtro.documentoId || r.documentoId === filtro.documentoId)
      .filter((r) => !filtro.clienteId || r.clienteId === filtro.clienteId)
      .filter((r) => filtro.constancia !== 'con' || r.constanciaId !== null)
      .filter((r) => filtro.constancia !== 'sin' || r.constanciaId === null);
  }

  async listarConstancias(filtro: FiltroDeConstancias) {
    const estado = filtro.estado ?? 'vigente';
    return [...this.constancias.guardadas.values()]
      .filter((c) => estado === 'todos' || c.estado === (estado === 'anulada' ? 'anulada' : 'vigente'))
      .filter((c) => !filtro.clienteId || c.clienteId === filtro.clienteId)
      .filter((c) => !filtro.impuesto || c.impuesto === filtro.impuesto);
  }

  async archivoDeLaConstancia(constanciaId: string) {
    return this.constancias.guardadas.get(constanciaId)?.archivoId ?? null;
  }
}

/** Documentos en memoria: `revisar` puede fallar con el error que se programe; guardar y eliminar aplican de una vez. */
export class DocumentosEnMemoria implements DocumentosProtegidos {
  readonly guardados = new Map<string, { contenido: Buffer; recursoDueno: string }>();
  revisiones = 0;
  errorAlRevisar: Error | null = null;

  async revisar(_operador: Operador, contenido: Buffer): Promise<DocumentoRevisado> {
    this.revisiones += 1;
    if (this.errorAlRevisar) throw this.errorAlRevisar;
    return contenido as unknown as DocumentoRevisado;
  }

  async guardarRevisado(
    _operador: Operador,
    documento: DocumentoRevisado,
    opciones: { recursoDueno: string },
  ): Promise<DocumentoGuardado> {
    const contenido = documento as unknown as Buffer;
    const id = crypto.randomUUID();
    this.guardados.set(id, { contenido, recursoDueno: opciones.recursoDueno });
    return { id, tipoMime: 'application/pdf', sha256: `huella-${id}`, tamanoBytes: contenido.length, paginas: 1 };
  }

  guardar(): Promise<DocumentoGuardado> {
    throw new Error('Las constancias solo guardan documentos ya revisados.');
  }

  async abrir(archivoId: string, recursoDueno: string): Promise<DocumentoAbierto> {
    const archivo = this.guardados.get(archivoId);
    if (archivo?.recursoDueno !== recursoDueno) throw new RecursoNoEncontrado('El archivo');
    return {
      tipoMime: 'application/pdf',
      tamanoBytes: archivo.contenido.length,
      sha256: `huella-${archivoId}`,
      creadoEn: new Date(),
      contenido: Readable.from(archivo.contenido),
    };
  }

  async eliminar(archivoId: string, recursoDueno: string): Promise<void> {
    if (this.guardados.get(archivoId)?.recursoDueno !== recursoDueno) throw new RecursoNoEncontrado('El archivo');
    this.guardados.delete(archivoId);
  }
}
