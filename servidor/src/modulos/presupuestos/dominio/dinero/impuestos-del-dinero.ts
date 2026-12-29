/** Los impuestos de cada mes de pago: el calculado, o el que la persona puso en su lugar. */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { desplazarMes, mesesEntre } from '../meses.js';
import type { DatosDelDinero } from './entrada.js';
import { calcularImpuestos, type ImpuestoDeUnMes, type ResultadoDeImpuestos } from './impuestos.js';
import { actividadPorMes, type PrevistoRepartido } from './previsto-en-dinero.js';
import type { ImpuestoDelMesDto } from './salida.js';

export interface ImpuestoConMes {
  mes: string;
  centavos: number;
  dto: ImpuestoDelMesDto;
}

/** Desde el primer mes sin declarar; sin declaraciones, desde el mes anterior (que se paga este). */
function mesesDeActividad(datos: DatosDelDinero): string[] {
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  const desde = datos.impuestos?.primerMesSinDeclarar ?? desplazarMes(mesActual, -1);
  const hasta = desplazarMes(mesActual, datos.meses - 1);
  return Array.from({ length: Math.max(0, mesesEntre(desde, hasta)) }, (_, i) => desplazarMes(desde, i));
}

/** Lo que ya venció se paga en el mes actual: un solo monto por impuesto. */
function juntarVencidos(impuestos: readonly ImpuestoDeUnMes[], mesActual: string): ImpuestoDeUnMes[] {
  const juntos = new Map<string, ImpuestoDeUnMes>();
  for (const { mes, clase, centavos } of impuestos) {
    const pago = mes > mesActual ? mes : mesActual;
    const antes = juntos.get(`${pago}|${clase}`)?.centavos ?? 0;
    juntos.set(`${pago}|${clase}`, { mes: pago, clase, centavos: antes + centavos });
  }
  return [...juntos.values()];
}

function calculados(reparto: PrevistoRepartido, datos: DatosDelDinero): ResultadoDeImpuestos {
  const { impuestos, parametros, hoy } = datos;
  if (!parametros.calcularImpuestos || !impuestos) return { impuestos: [], avisos: [] };
  const actividad = actividadPorMes(reparto, datos);
  const meses = mesesDeActividad(datos);
  const resultado = calcularImpuestos({
    regimen: impuestos.regimen,
    tasas: impuestos.tasas,
    remanenteCentavos: impuestos.remanenteCentavos,
    meses: meses.map((mes) => ({ mes, actividad: actividad(mes) })),
  });
  const mesActual = `${hoy.slice(0, 7)}-01`;
  const atrasado = meses.some((mes) => mes < desplazarMes(mesActual, -1));
  return {
    impuestos: juntarVencidos(resultado.impuestos, mesActual),
    avisos: atrasado ? [...resultado.avisos, 'meses_sin_declarar'] : resultado.avisos,
  };
}

export function impuestosDelDinero(reparto: PrevistoRepartido, datos: DatosDelDinero) {
  const { impuestos, avisos } = calculados(reparto, datos);
  const clave = (i: { mes: string; clase: string }) => `${i.mes}|${i.clase}`;
  const ajustes = new Map(datos.ajustes.map((ajuste) => [clave(ajuste), ajuste]));
  const porClave = new Map(impuestos.map((impuesto) => [clave(impuesto), impuesto]));
  const todos = [...new Map([...porClave, ...ajustes]).values()];
  const conMes: ImpuestoConMes[] = todos.map(({ mes, clase }) => {
    const calculado = porClave.get(clave({ mes, clase }));
    const ajuste = ajustes.get(clave({ mes, clase }));
    const centavos = ajuste?.centavos ?? calculado?.centavos ?? 0;
    const dto = {
      clase,
      monto: deCentavos(centavos),
      calculado: calculado ? deCentavos(calculado.centavos) : null,
      ajustado: ajuste !== undefined,
      motivo: ajuste?.motivo ?? null,
    };
    return { mes, centavos, dto };
  });
  return { impuestos: conMes.filter(({ centavos, dto }) => centavos > 0 || dto.ajustado), avisos };
}
