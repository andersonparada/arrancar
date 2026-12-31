import { createHash } from 'node:crypto';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { normalizarNit } from '../../../../core/compartido/dominio/objetos-valor/nit.js';
import type { ArchivoDeFilas, LectorDeFilas } from '../../../../core/intercambio/aplicacion/puertos/lector-de-filas.js';
import { EmpresaSinNit } from '../../../dominio/errores-de-documento.js';
import type { LoteDeDte } from '../../../dominio/bandeja/lote-de-dte.js';
import { leerDteDeLaSat, type ResultadoDeLaLectura } from '../../dte/lector-de-dte-sat.js';
import { construirMapa, type MapaDeEncabezados } from '../../dte/mapa-de-encabezados-sat.js';
import type { DatosDeLaEmpresaParaVentas } from '../../puertos/puertos-de-documentos.js';
import type {
  ConfiguracionDeLaImportacion,
  ConsultasParaImportar,
  FacturasSustituidas,
  LectorDeConfiguracionDeImportacion,
  RepositorioDeLotesDeDte,
  RepositorioParaImportar,
} from '../../puertos/puertos-de-la-bandeja.js';
import { clasificarCarga, type ConocimientoPrevio, type PlanDeCarga } from './clasificador-de-carga.js';
import { resumenDelLote, type OrigenDelArchivo } from './resumen-del-lote.js';

const RECURSO = 'libro-de-ventas.dte-emitidos';

export interface PeticionDeImportar {
  archivo: Buffer;
  nombreDelArchivo: string;
}

/** El lote que quedó guardado y los avisos para el usuario. */
export interface ResultadoDeImportar {
  lote: LoteDeDte;
  avisos: string[];
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  lector: LectorDeFilas;
  configuracion: LectorDeConfiguracionDeImportacion;
  datosDeLaEmpresa: DatosDeLaEmpresaParaVentas;
  reloj: Reloj;
  lotes: RepositorioDeLotesDeDte;
  carga: RepositorioParaImportar;
  consultas: ConsultasParaImportar;
  sustituidas: FacturasSustituidas;
  auditoria: Auditoria;
}

interface Lectura {
  archivo: ArchivoDeFilas;
  configuracion: ConfiguracionDeLaImportacion;
  mapa: MapaDeEncabezados;
  sha256: string;
}

/** Los avisos de la carga: lo que se supuso al leer y lo que el usuario debería revisar. */
function avisosDeLaCarga(origen: { leidas: ResultadoDeLaLectura; plan: PlanDeCarga; repetido: boolean }): string[] {
  const { leidas, plan, repetido } = origen;
  const avisos = [...leidas.avisos];
  if (repetido) avisos.push('Este mismo archivo ya se había subido antes.');
  if (plan.anuladasYaRegistradas > 0) {
    avisos.push(
      `${plan.anuladasYaRegistradas} DTE ya registrado(s) aquí se anularon en la SAT: si siguen vigentes en el libro, anúlelos.`,
    );
  }
  if (plan.bloqueadas > 0) {
    avisos.push(
      `${plan.bloqueadas} DTE quedaron bloqueados (otra empresa, anteriores al inicio o compras): revíselos.`,
    );
  }
  return avisos;
}

/**
 * Carga a la bandeja el archivo de «DTE emitidos» de la SAT (`.xls`, `.xlsx` o CSV). Lee el archivo fuera de la
 * transacción; después, en una sola transacción (el lote entra entero o no entra): lee y convierte las filas, las crea
 * pendientes (registradas si el libro ya las tiene, bloqueadas por su motivo, con el cliente por NIT), actualiza las que
 * cambiaron (auditando `corregir`), guarda el lote con su resumen y avisa. No registra nada fiscal: se puede volver a
 * subir el mismo archivo cuantas veces haga falta. El archivo no se guarda, solo su huella.
 */
export class ImportarDteEmitidos {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws EmpresaSinNit, ArchivoDeLaSatNoReconocido, y los errores de lectura del archivo (formato, tamaño, filas). */
  async ejecutar(operador: Operador, peticion: PeticionDeImportar): Promise<ResultadoDeImportar> {
    const lectura = await this.leer(operador, peticion.archivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cargar(operador, peticion, lectura));
  }

  private async leer(operador: Operador, contenido: Buffer): Promise<Lectura> {
    const configuracion = await this.dependencias.configuracion.paraEmpresa(operador);
    const mapa = construirMapa();
    const archivo = await this.dependencias.lector.leerFilas(contenido, mapa.esperados);
    return { archivo, configuracion, mapa, sha256: createHash('sha256').update(contenido).digest('hex') };
  }

  private async cargar(
    operador: Operador,
    peticion: PeticionDeImportar,
    lectura: Lectura,
  ): Promise<ResultadoDeImportar> {
    const { lotes, reloj, datosDeLaEmpresa } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const leidas = leerDteDeLaSat(lectura.archivo, {
      mapa: lectura.mapa,
      nitDeLaEmpresa: await this.nitDeLaEmpresa(operador),
      zonaHoraria: lectura.configuracion.zonaHoraria,
      decimales: lectura.configuracion.decimales,
      hoy,
    });
    const loteId = crypto.randomUUID();
    const fechaDeInicio = await datosDeLaEmpresa.fechaDeInicio(operador);
    const plan = clasificarCarga(leidas.filas, await this.conocer(operador, { loteId, fechaDeInicio }, leidas));
    const lote = resumenDelLote(origenDelArchivo({ operador, loteId, lectura, peticion }), leidas, plan);
    const repetido = (await lotes.buscarPorSha256(lectura.sha256)) !== null;
    await lotes.agregar(lote);
    await this.aplicar(plan, { loteId, hoy });
    return { lote, avisos: avisosDeLaCarga({ leidas, plan, repetido }) };
  }

  /** Lo que ya hay de las filas del archivo: en la bandeja, en el libro de esta empresa, en otra empresa y en clientes. */
  private async conocer(
    operador: Operador,
    lote: { loteId: string; fechaDeInicio: string | null },
    leidas: ResultadoDeLaLectura,
  ): Promise<ConocimientoPrevio> {
    const { consultas, carga } = this.dependencias;
    const autorizaciones = leidas.filas.map(({ datos }) => datos.autorizacionFel);
    const existentes = await carga.existentes(autorizaciones);
    const nuevas = autorizaciones.filter((autorizacion) => !existentes.has(autorizacion));
    const nits = [...new Set(leidas.filas.map(({ datos }) => datos.nitReceptor))];
    return {
      empresaId: operador.empresaId,
      ...lote,
      existentes,
      documentosQueOcupan: await consultas.documentosQueOcupan(nuevas),
      registradasEnOtraEmpresa: await consultas.registradasEnOtraEmpresa(nuevas),
      clientesPorNit: await consultas.clientesPorNit(nits),
      usuarioId: operador.usuarioId,
      sustituidas: await this.sustituidasDe(operador, nuevas),
    };
  }

  /** Las que sustituyó el Libro y las que sabe Factura electrónica; la de esta última manda. */
  private async sustituidasDe(operador: Operador, autorizaciones: string[]): Promise<Map<string, string>> {
    const { consultas, sustituidas } = this.dependencias;
    const delLibro = await consultas.sustituidasEnElLibro(autorizaciones);
    return new Map([...delLibro, ...(await sustituidas.entre(operador, autorizaciones))]);
  }

  private async nitDeLaEmpresa(operador: Operador): Promise<string> {
    const nit = await this.dependencias.datosDeLaEmpresa.nit(operador);
    if (!nit) throw new EmpresaSinNit();
    return normalizarNit(nit);
  }

  /** Escribe el plan: filas nuevas, filas con datos nuevos (y su auditoría) y filas que solo cambian de lote. */
  private async aplicar(plan: PlanDeCarga, { loteId, hoy }: { loteId: string; hoy: string }): Promise<void> {
    const { carga, auditoria } = this.dependencias;
    await carga.agregarVarias(plan.nuevas);
    await carga.moverALote(
      plan.sinCambio.map((fila) => fila.id.valor),
      loteId,
    );
    for (const { fila, anterior, campos } of plan.actualizadas) {
      await carga.actualizarDatosDeLaSat(fila);
      await auditoria.registrar({
        recurso: RECURSO,
        registroId: fila.id.valor,
        accion: 'corregir',
        anterior,
        motivo: `Lote del ${hoy}: ${campos.join(', ')}`,
      });
    }
  }
}

function origenDelArchivo(datos: {
  operador: Operador;
  loteId: string;
  lectura: Lectura;
  peticion: PeticionDeImportar;
}): OrigenDelArchivo {
  const { operador, loteId, lectura, peticion } = datos;
  return {
    loteId,
    empresaId: operador.empresaId,
    formato: lectura.archivo.formato,
    nombreDelArchivo: peticion.nombreDelArchivo,
    sha256: lectura.sha256,
    tamanoEnBytes: peticion.archivo.length,
    encabezadosNoReconocidos: lectura.archivo.noReconocidos,
  };
}
