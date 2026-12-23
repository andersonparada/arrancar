import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Activo } from '../../../dominio/activo.js';
import type { Clase } from '../../../dominio/clase.js';
import { Costo } from '../../../dominio/costo.js';
import { ActivoInvalido, SinClaseParaElInciso } from '../../../dominio/errores-de-activo.js';
import { INCISOS_FISCALES, type IncisoFiscal } from '../../../dominio/incisos-fiscales.js';
import { validarFechaDeAdquisicion, validarUbicacion } from '../activos/comprobaciones-de-activo.js';
import { SembrarClases } from '../clases/sembrar-clases.js';
import { proponerCodigo } from '../activos/proponer-codigo.js';
import { costosDeEvento, eventoDeCapitalizacion } from '../costos/eventos-de-costos.js';
import type { DependenciasDeRecibirDeOrigen } from './dependencias-de-origen.js';

/** Lo que manda el módulo de origen (la orden `activos-fijos.recibir_activo_de_origen`). */
export interface ActivoDeOrigenPedido {
  modulo: string;
  origenId: string;
  claseIncisoFiscal: string;
  descripcion: string;
  localidadId: string;
  fechaDisponible: string;
  costoCentavos: number;
}

function incisoValido(inciso: string): IncisoFiscal {
  const conocido = INCISOS_FISCALES.find((candidato) => candidato === inciso);
  if (!conocido) throw new ActivoInvalido('El tipo de activo que pide el módulo de origen no existe.');
  return conocido;
}

export class RecibirActivoDeOrigen {
  constructor(private readonly dependencias: DependenciasDeRecibirDeOrigen) {}

  /**
   * Da de alta el activo del balance que entrega otro módulo (la plantación que sale de formación): clase del inciso
   * fiscal pedido, un solo costo (`de_otro_modulo`, el acumulado) y disponible para uso en `fechaDisponible`, con los
   * parámetros de su clase. No pasa por la bandeja del libro. Idempotente: con el mismo módulo y origen responde el activo
   * que ya existe. Publica `activo_capitalizado` dentro de la transacción, con `moduloDeOrigen`.
   * @throws ActivoInvalido, SinClaseParaElInciso, FechaAnteriorAlInicio, CostoInvalido o los errores de poner en uso.
   */
  async ejecutar(
    operador: Operador,
    pedido: ActivoDeOrigenPedido,
  ): Promise<{ activoId: string; claseDeActivoId: string }> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { activoId, claseDeActivoId, evento } = await this.recibir(operador, pedido);
      if (evento) await publicadorEventos.publicar([evento]);
      return { activoId, claseDeActivoId };
    });
  }

  private async recibir(operador: Operador, pedido: ActivoDeOrigenPedido) {
    const { origen, repositorio, reloj } = this.dependencias;
    const { modulo, origenId } = pedido;
    const existente = await origen.activoDeOrigenBloqueando({ modulo, origenId });
    if (existente) {
      const { claseId } = existente.instantanea();
      return { activoId: existente.id.valor, claseDeActivoId: claseId, evento: null };
    }
    const clase = await this.claseDe(pedido, operador);
    await this.comprobar(operador, pedido);
    const activo = await this.crearActivo(operador, { pedido, clase });
    await repositorio.agregar(activo);
    const costo = await this.guardarCosto(operador, { pedido, activoId: activo.id.valor });
    await this.ponerDisponible(operador, { activoId: activo.id.valor, fecha: pedido.fechaDisponible });
    const incisoFiscal = clase.instantanea().incisoFiscal;
    const evento = eventoDeCapitalizacion({ activo, incisoFiscal }, costosDeEvento([costo]), {
      hoy: await reloj.hoy(operador),
    });
    return { activoId: activo.id.valor, claseDeActivoId: clase.id.valor, evento };
  }

  private async guardarCosto(
    operador: Operador,
    { pedido, activoId }: { pedido: ActivoDeOrigenPedido; activoId: string },
  ) {
    const costo = Costo.deOtroModulo({
      ...{ empresaId: Identificador.desde(operador.empresaId), activoId, fecha: pedido.fechaDisponible },
      ...{ montoCentavos: pedido.costoCentavos, descripcion: `Entregado por ${pedido.modulo}` },
    });
    await this.dependencias.costos.agregarVarios([costo]);
    return costo;
  }

  /** Lo pone en uso («Disponible para uso») con los parámetros de su clase, en la fecha que dice el módulo de origen. */
  private async ponerDisponible(operador: Operador, { activoId, fecha }: { activoId: string; fecha: string }) {
    const solicitud = { fechaDeInicioDeUso: fecha };
    await this.dependencias.activador.ejecutar(operador, {
      ...{ activoIds: [activoId], fechaDeInicioDeUso: fecha, ubicacion: null },
      solicitudDe: () => solicitud,
    });
  }

  private async claseDe(pedido: ActivoDeOrigenPedido, operador: Operador): Promise<Clase> {
    const { clases, topes } = this.dependencias;
    await new SembrarClases({ repositorio: clases, topes }).ejecutar(operador);
    const clase = await this.dependencias.origen.claseActivaDelInciso(incisoValido(pedido.claseIncisoFiscal));
    if (!clase) throw new SinClaseParaElInciso();
    return clase;
  }

  private async comprobar(operador: Operador, pedido: ActivoDeOrigenPedido): Promise<void> {
    await validarFechaDeAdquisicion(this.dependencias, { operador, fecha: pedido.fechaDisponible });
    await validarUbicacion(this.dependencias, { localidadId: pedido.localidadId, departamentoId: null });
  }

  private async crearActivo(operador: Operador, { pedido, clase }: { pedido: ActivoDeOrigenPedido; clase: Clase }) {
    const codigo = await proponerCodigo(this.dependencias, operador);
    const { modulo, origenId, descripcion, localidadId, fechaDisponible } = pedido;
    return Activo.crear(
      Identificador.desde(operador.empresaId),
      {
        datos: {
          ...{ codigo, descripcion, claseId: clase.id.valor, activoPadreId: null, tipoDeRegistro: 'activo' },
          ...{ origen: 'construccion', propietario: null, formaDeTenencia: null, fechaDeAdquisicion: fechaDisponible },
          ...{ valorComoGanadoComun: null, valorDeMatricula: null, valorCatastral: null },
          ...{ valoresDelInmuebleCompleto: false, marca: null, modelo: null, numeroDeSerie: null, placa: null },
          ...{ cantidad: 1, observaciones: `Entregado por ${modulo}` },
        },
        ubicacion: { enBodega: false, localidadId, departamentoId: null, responsable: null },
        deOrigen: { modulo, origenId },
      },
      clase.instantanea().incisoFiscal,
    );
  }
}
