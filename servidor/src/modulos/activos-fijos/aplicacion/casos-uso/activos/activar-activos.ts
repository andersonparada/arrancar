import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ActivoPuestoEnUso } from '../../../dominio/eventos.js';
import type { Activo, PropiedadesDeActivo } from '../../../dominio/activo.js';
import type { PropiedadesDeCosto } from '../../../dominio/costo.js';
import type { IncisoFiscal } from '../../../dominio/incisos-fiscales.js';
import { ComponenteSeTrasladaConSuPrincipal } from '../../../dominio/errores-de-traslado.js';
import type { PrimerMes } from '../../../dominio/depreciacion/meses.js';
import type { ActivoFichaDto, SolicitudDePonerEnUso, UbicacionAlPonerEnUso } from '../../dto/activo.dto.js';
import type { TopesPorInciso } from '../../puertos/lector-de-topes.js';
import { validarUbicacion } from './comprobaciones-de-activo.js';
import { exigirMesAbierto } from '../traslados/dependencias-de-traslados.js';
import type { DependenciasDeUso } from './dependencias-de-uso.js';
import { planearUso } from './plan-de-uso.js';
import { UbicadorAlPonerEnUso } from './ubicar-al-poner-en-uso.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

/** Lo que se pide poner disponible: los activos, la fecha y parámetros de cada uno, y la ubicación común. */
export interface PedidoDeActivar {
  activoIds: readonly string[];
  fechaDeInicioDeUso: string;
  /** Lo que el usuario escribió para un activo; lo que falte lo propone su clase. */
  solicitudDe: (activoId: string) => SolicitudDePonerEnUso;
  ubicacion: UbicacionAlPonerEnUso | null | undefined;
}

interface ReglasDeLaEmpresa {
  topes: TopesPorInciso;
  primerMes: PrimerMes;
  fechaDeInicio: string | null;
}

interface ContextoDeActivar {
  operador: Operador;
  pedido: PedidoDeActivar;
  reglas: ReglasDeLaEmpresa;
}

/** El aviso a Contabilidad: la fecha de uso y la suma de los costos vigentes, que pasan de «construcciones en curso» a su clase. */
function eventoDePuestaEnUso(datos: {
  propiedades: Readonly<PropiedadesDeActivo>;
  incisoFiscal: IncisoFiscal;
  costos: readonly PropiedadesDeCosto[];
  fecha: string;
}): ActivoPuestoEnUso {
  const { propiedades, incisoFiscal, costos, fecha } = datos;
  return new ActivoPuestoEnUso({
    empresaId: propiedades.empresaId.valor,
    activoId: propiedades.id.valor,
    claseId: propiedades.claseId,
    incisoFiscal,
    localidadId: propiedades.localidadId,
    departamentoId: propiedades.departamentoId,
    fecha,
    periodo: `${fecha.slice(0, 7)}-01`,
    costoCentavos: costos.reduce((total, costo) => total + costo.montoCentavos, 0),
    moduloDeOrigen: propiedades.moduloDeOrigen,
  });
}

/** Un componente no puede cambiar de ubicación sin su principal en el lote. */
function exigirPrincipalConComponentes(activos: readonly Activo[]): void {
  const ids = new Set(activos.map((activo) => activo.id.valor));
  for (const activo of activos) {
    const { activoPadreId, codigo } = activo.instantanea();
    if (activoPadreId && !ids.has(activoPadreId)) throw new ComponenteSeTrasladaConSuPrincipal(codigo);
  }
}

/**
 * Pone en uso («Disponible para uso») uno o varios activos en una sola transacción, con el candado compartido del
 * cierre: es lo que comparten `PonerEnUso` y `PonerEnUsoVarios`. Todo o nada.
 */
export class ActivadorDeActivos {
  private readonly ubicador: UbicadorAlPonerEnUso;

  constructor(private readonly dependencias: DependenciasDeUso) {
    this.ubicador = new UbicadorAlPonerEnUso(dependencias);
  }

  /** @returns las fichas en el orden pedido; publica `activo_trasladado` de los traslados al confirmar. */
  async ejecutar(operador: Operador, pedido: PedidoDeActivar): Promise<ActivoFichaDto[]> {
    const { unidadDeTrabajo, topes, primerMes, publicadorEventos, cargaInicial } = this.dependencias;
    const deConfiguracion = {
      topes: await topes.paraEmpresa(operador),
      primerMes: await primerMes.paraEmpresa(operador),
    };
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { fechaDeInicio } = await cargaInicial.obtener(operador);
      const reglas = { ...deConfiguracion, fechaDeInicio };
      const { fichas, eventos } = await this.activar({ operador, pedido, reglas });
      await publicadorEventos.publicar(eventos);
      return fichas;
    });
  }

  private async activar(contexto: ContextoDeActivar) {
    const { cierres, ubicaciones, consultas } = this.dependencias;
    const { operador, pedido } = contexto;
    await cierres.bloquear('compartido');
    await exigirMesAbierto(cierres, pedido.fechaDeInicioDeUso);
    if (pedido.ubicacion) await validarUbicacion({ ubicaciones }, pedido.ubicacion);
    const activos = await this.cargar(pedido.activoIds);
    if (pedido.ubicacion) exigirPrincipalConComponentes(activos);
    const eventos: EventoDominio[] = [];
    for (const activo of activos) eventos.push(await this.ponerUno(activo, contexto));
    const { fechaDeInicioDeUso: fecha, ubicacion } = pedido;
    if (ubicacion) eventos.push(...(await this.ubicador.ubicar({ operador, activos, fecha, ubicacion })));
    const fichas = await unoPorUno(pedido.activoIds, (id) => consultas.obtener(id));
    return { fichas, eventos };
  }

  private async cargar(ids: readonly string[]): Promise<Activo[]> {
    const bloqueados = await this.dependencias.repositorio.buscarBloqueando(ids);
    if (bloqueados.length !== ids.length) throw new RecursoNoEncontrado('El activo');
    return ids.map((id) => bloqueados.find((activo) => activo.id.valor === id)!);
  }

  private async ponerUno(activo: Activo, { operador, pedido, reglas }: ContextoDeActivar): Promise<EventoDominio> {
    const { repositorio, clases, costos, tramos, cierres, saldos } = this.dependencias;
    activo.exigirEnConstruccion();
    const propiedades = activo.instantanea();
    const activoId = propiedades.id.valor;
    const clase = await clases.buscar(Identificador.desde(propiedades.claseId));
    if (!clase) throw new RecursoNoEncontrado('La clase de activo');
    const { incisoFiscal } = clase.instantanea();
    const vigentes = (await costos.vigentesDeActivo(activoId)).map((costo) => costo.instantanea());
    const plan = planearUso({
      activo: propiedades,
      clase: clase.instantanea(),
      costos: vigentes,
      saldoInicial: await saldos.fiscalDeActivo(activoId),
      solicitud: pedido.solicitudDe(activoId),
      primerMes: reglas.primerMes,
      porcentajeMaximo: reglas.topes[incisoFiscal].porcentajeMaximo,
      ultimoMesCerrado: await cierres.ultimoMesCerrado(),
      fechaDeInicioDeLaEmpresa: reglas.fechaDeInicio,
    });
    activo.ponerEnUso(plan.datos);
    await repositorio.guardar(activo);
    await tramos.agregarVarios({ empresaId: operador.empresaId, activoId, tramos: plan.tramos });
    return eventoDePuestaEnUso({ propiedades, incisoFiscal, costos: vigentes, fecha: pedido.fechaDeInicioDeUso });
  }
}
