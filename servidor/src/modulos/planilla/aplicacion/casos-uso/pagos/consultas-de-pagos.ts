import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDelRetiro, PagoDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { inicioQueManda } from '../../../dominio/pagos/limite-del-dia-de-entrega.js';
import { proyectarPago, proyectarRetiro, type PagoDto, type RetiroDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { FiltroDePagos } from '../../puertos/puertos-de-pagos.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';
import { pagosVistosCompletos, retirosVistosCompletos } from './alcance-del-pago.js';
import { fichaDelPago, fichaDelRetiro } from './ficha-del-pago.js';

type Lectura = Pick<DependenciasDePagos, 'unidadDeTrabajo' | 'pagos' | 'retiros' | 'consultas'>;

/** La lista de pagos de la empresa (los últimos 200), con los recibos que el usuario ve. */
export class ListarPagos {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, datos: { filtro: FiltroDePagos; vista: VistaDeMontos }): Promise<PagoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lista = await consultas.listar(datos.filtro);
      const completos = await pagosVistosCompletos(consultas, lista);
      const ids = lista.flatMap(({ recibos }) => recibos.map(({ trabajadorId }) => trabajadorId));
      const nombres = await consultas.nombresDeTrabajadores(ids);
      return lista.map((pago) => {
        const vista = completos.has(pago.id) ? datos.vista : { verMontos: false };
        return proyectarPago(pago, { nombres, vista });
      });
    });
  }
}

/** Un pago con sus recibos y, si fue en efectivo, si salió del dinero guardado. @throws RecursoNoEncontrado */
export class ObtenerPago {
  constructor(private readonly dependencias: Lectura & Pick<DependenciasDePagos, 'dineroGuardado' | 'custodios'>) {}

  ejecutar(operador: Operador, datos: { pagoId: string; vista: VistaDeMontos }): Promise<PagoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await this.dependencias.pagos.buscar(datos.pagoId);
      if (!pago) throw new RecursoNoEncontrado('El pago');
      const ficha = {
        ...(await fichaDelPago(this.dependencias, pago, { vista: datos.vista })),
        ...(await this.correcciones(pago)),
        ...(await this.planillaDelDia(pago)),
      };
      if (pago.forma !== 'efectivo_sin_banco') return ficha;
      const documento = { pagoDePlanillaId: pago.id };
      const salio = await this.dependencias.dineroGuardado.salioDeAhi(operador, documento);
      return { ...ficha, salioDelDineroGuardado: salio };
    });
  }

  /** Desde qué planilla se mide el día de entrega, para que la pantalla lo adelante al corregir. */
  private async planillaDelDia(pago: PagoDePlanilla) {
    const vigentes = pago.recibos.filter((r) => r.vigente).map((r) => r.reciboId);
    return { inicioDeLaPlanilla: inicioQueManda(await this.dependencias.consultas.periodosDe(vigentes)) };
  }

  private async correcciones(pago: PagoDePlanilla) {
    const { consultas, custodios } = this.dependencias;
    const { anterior, posterior } = await consultas.ligasDe(pago);
    const corregidoPorNombre = pago.corregidoPor ? await custodios.nombreDelUsuario(pago.corregidoPor) : null;
    return { reemplazaA: anterior, reemplazadoPor: posterior, corregidoPorNombre };
  }
}

/** La lista de retiros de efectivo con lo repartido de cada uno. */
export class ListarRetiros {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, datos: { estado?: EstadoDelRetiro; vista: VistaDeMontos }): Promise<RetiroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lista = await consultas.listarRetiros(datos.estado ? { estado: datos.estado } : {});
      const repartido = await consultas.repartidoDe(lista.map(({ id }) => id));
      const completos = await retirosVistosCompletos(
        consultas,
        lista.map(({ id }) => id),
      );
      return lista.map((retiro) => {
        const vistaDeLoRepartido = completos.has(retiro.id) ? datos.vista : { verMontos: false };
        return proyectarRetiro(retiro, {
          repartidoCentavos: repartido.get(retiro.id) ?? 0,
          vista: datos.vista,
          vistaDeLoRepartido,
        });
      });
    });
  }
}

/** Un retiro con lo repartido y lo disponible. @throws RecursoNoEncontrado */
export class ObtenerRetiro {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, datos: { retiroId: string; vista: VistaDeMontos }): Promise<RetiroDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const retiro = await this.dependencias.retiros.buscar(datos.retiroId);
      if (!retiro) throw new RecursoNoEncontrado('El retiro');
      return fichaDelRetiro(this.dependencias, retiro, { vista: datos.vista });
    });
  }
}
