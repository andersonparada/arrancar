/**
 * PL-11a por la API: la extra de una labor por hora se carga a la labor que la hizo y el sueldo llega también a una labor
 * a destajo. PL-11b: lo anotado después de calcular a alguien con sueldo obliga a calcular de nuevo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let conSueldo: string;
let planillaId: string;

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'Sueldo y extra', 'propietariosueldoyextra');
  const puestoId = await crearPuesto(de.cuenta, { tipoDePago: 'sueldo', salarioBase: '4500', unidadDelSalario: 'mes' });
  [conSueldo] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
  const porHora = de.gente[1]!;
  const horas = (orden: number, cuantas: string) =>
    dias.tarjeta(de.formas.porHora, [porHora], { orden, renglones: [{ persona: porHora, horas: cuantas }] });
  const anotado = await de.cuenta.propietario.post(
    dias.RUTA_DE_DIAS,
    dias.cuerpoDelDia(de.escenario, {
      cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
      fecha: '2026-03-02',
      personas: [dias.presente(porHora), dias.presente(conSueldo)],
      tarjetas: [
        horas(1, '6'),
        horas(2, '5'),
        dias.tarjeta(de.formas.porCaja, [conSueldo], { orden: 3, renglones: [{ persona: conSueldo, cantidad: '40' }] }),
      ],
    }),
  );
  expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);
  planillaId = (await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0)).id;
  const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}, 180_000);

/** A qué tarjeta (por su orden; nulo, la persona) va cada línea de esa naturaleza. */
const repartoDe = (trabajadorId: string, naturaleza: string) =>
  comoPropietario<{ orden: number | null; monto: string }>(
    `select t.orden, rp.monto::text as monto
       from planilla.repartos_de_linea rp
       join planilla.lineas_de_recibo l on l.id = rp.linea_id
       join planilla.recibos r on r.id = l.recibo_id
       left join planilla.tarjetas_del_dia t on t.id = rp.tarjeta_id
      where r.planilla_id = $1 and r.trabajador_id = $2 and l.naturaleza = $3
      order by t.orden nulls last`,
    [planillaId, trabajadorId, naturaleza],
  );

describe('el reparto de la extra por hora y del sueldo', () => {
  it('las horas extra van a la segunda labor, que las hizo, aunque la primera tenga mayor parte', async () => {
    // Tres horas con recargo sobre la hora de su jornal (Q16.25), que pasa de los Q16.00 de la labor.
    expect(await repartoDe(de.gente[1]!, 'salario_extraordinario')).toEqual([{ orden: 2, monto: '73.13' }]);
  });

  it('el día de la persona con sueldo va a su labor a destajo', async () => {
    expect(await repartoDe(conSueldo, 'salario_ordinario')).toEqual([
      { orden: 3, monto: '150.00' },
      { orden: null, monto: '900.00' },
    ]);
  });
});

/** Una labor por día de quien tiene sueldo no deja novedad: solo el reparto del recibo dice si ya se contó. */
describe('lo anotado a alguien con sueldo después de calcular', () => {
  it('detiene la aprobación hasta calcular de nuevo', async () => {
    const aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Aprueba',
      apellidos: 'Sueldos',
      permisos: [
        'planilla.planillas.ver',
        'planilla.planillas.aprobar',
        'planilla.montos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const anotado = await de.cuenta.propietario.post(
      dias.RUTA_DE_DIAS,
      dias.cuerpoDelDia(de.escenario, {
        cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
        fecha: '2026-03-03',
        personas: [dias.presente(conSueldo)],
        tarjetas: [dias.tarjeta(de.formas.porDia, [conSueldo])],
      }),
    );
    expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}`;
    const motivos = {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
      motivoSinDocumento: 'Documentos en trámite',
    };

    const conElRecibo = await aprobador.post(`${ruta}/aprobar`, motivos);
    expect((await de.cuenta.propietario.post(`${ruta}/calcular`, {})).estado).toBe(200);
    const recalculada = await aprobador.post(`${ruta}/aprobar`, motivos);

    expect(conElRecibo.cuerpo.error?.codigo, JSON.stringify(conElRecibo.cuerpo)).toBe('dias_sin_calcular');
    expect(recalculada.estado, JSON.stringify(recalculada.cuerpo)).toBe(200);
  }, 60_000);
});
