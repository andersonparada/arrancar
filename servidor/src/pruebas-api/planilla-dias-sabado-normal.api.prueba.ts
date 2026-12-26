/**
 * SEMANA-QA por la API: el sábado de medio día que es la jornada normal (`horario_normal`, §6.4) cuenta un día entero en
 * el pago, el séptimo, el libro de salarios y el costo; las horas anotadas siguen siendo las de verdad.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();

let de: dias.EscenarioDelDia;
let conJornal: string;
let porHora: string;
let planillaId: string;

const SABADO = '2026-03-07';
const normal = { medioDia: true, causaDelDiaIncompleto: 'horario_normal' };

async function anotar(cuadrillaId: string, fecha: string): Promise<void> {
  const sabado = fecha === SABADO;
  const personas = [conJornal, porHora].map((id) => dias.presente(id, sabado ? normal : {}));
  const tarjetas = [
    dias.tarjeta(de.formas.porDia, [conJornal]),
    dias.tarjeta(de.formas.porHora, [porHora], {
      orden: 2,
      renglones: [{ persona: porHora, horas: sabado ? '4' : '8' }],
    }),
  ];
  const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha, personas, tarjetas });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

/** El salario ordinario del recibo: los días trabajados y el séptimo. */
async function salarioDe(trabajadorId: string) {
  const [fila] = await comoPropietario<{ monto: string; bono: string }>(
    `select sum(l.monto) filter (where l.naturaleza = 'salario_ordinario')::text as monto,
            sum(l.monto) filter (where l.naturaleza = 'bonificacion_incentivo')::text as bono
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id and r.vigente
      where r.trabajador_id = $1`,
    [trabajadorId],
  );
  return fila!;
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El sábado normal', 'propietariosabadonormal');
  conJornal = de.gente[1]!;
  // Sin jornal pactado: lo suyo sale del precio de la hora (con jornal, el pactado completaría además cada día).
  const puestoId = await crearPuesto(de.cuenta, { tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  [porHora] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
  const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
  for (const dia of ['02', '03', '04', '05', '06', '07']) await anotar(cuadrillaId, `2026-03-${dia}`);
  planillaId = (await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0)).id;
  const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}, 180_000);

describe('el sábado de jornada normal', () => {
  it('a jornal paga seis días y el séptimo de una semana completa', async () => {
    // 6 días de Q130 y un séptimo de Q130; la bonificación, por los siete días.
    expect(await salarioDe(conJornal)).toEqual({ monto: '910.00', bono: '58.33' });
  });

  it('por hora paga las cuatro horas y lo que falta para el día, a su precio', async () => {
    // Cinco días de 8 horas a Q16 (640), el sábado 64 + 64, y el séptimo.
    const [semana] = await comoPropietario<{ monto: string }>(
      `select sum(n.cantidad * n.precio) filter (where n.clase = 'dias')::numeric(14,2)::text as monto
         from planilla.novedades n where n.trabajador_id = $1 and n.fecha = $2 and n.estado = 'vigente'`,
      [porHora, SABADO],
    );
    expect(semana!.monto).toBe('64.00');
    expect((await salarioDe(porHora)).monto).toBe('896.00');
  });

  it('el recibo cuenta el día entero y conserva las horas trabajadas; el costo no deja tiempo cortado', async () => {
    const [tiempo] = await comoPropietario<{ contados: string; trabajados: string }>(
      `select f.contados::numeric(6,2)::text as contados, f.trabajados::numeric(6,2)::text as trabajados
         from planilla.recibos r, set_config('app.empresa_id', r.empresa_id::text, true) e,
              planilla.tiempo_trabajado_del_recibo(r.id) f
        where r.trabajador_id = $1 and r.vigente`,
      [conJornal],
    );
    expect(tiempo).toEqual({ contados: '6.00', trabajados: '5.50' });
    const partes = await comoPropietario<{ parte: string; cuenta: string }>(
      `select sum(f.parte)::numeric(6,2)::text as parte, sum(f.cuenta)::numeric(6,2)::text as cuenta
         from planilla.asistencias_del_dia a, set_config('app.empresa_id', a.empresa_id::text, true) e,
              planilla.trabajo_para_repartir(array[a.trabajador_id], $2, $2, '{}') f
        where a.trabajador_id = $1 and a.vigente and a.parte < 1`,
      [conJornal, SABADO],
    );
    expect(partes).toEqual([{ parte: '1.00', cuenta: '1.00' }]);
  });

  it('si el precio de la labor por hora llega después, completa las horas y lo que falta del día', async () => {
    const forma = await dias.crearForma(de.cuenta, { forma: 'hora', usaJornalDeLaPersona: false });
    const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const tarjetas = [dias.tarjeta(forma, [porHora], { renglones: [{ persona: porHora, horas: '4' }] })];
    const personas = [dias.presente(porHora, normal)];
    const fecha = '2026-03-21';
    const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha, personas, tarjetas });
    const guardado = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(201);

    const puesto = await de.cuenta.propietario.post('/api/planilla/precios-de-labor', {
      ...{ formaDeLaborId: forma, localidadId: null, precio: '16', vigenteDesde: '2026-03-02' },
      ...{ motivo: 'Precio de la temporada', acuerdoFirmadoEn: null },
    });

    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
    const nacidas = await comoPropietario<{ clase: string; monto: string }>(
      `select n.clase, (n.cantidad * n.precio)::numeric(14,2)::text as monto
         from planilla.novedades n where n.trabajador_id = $1 and n.fecha = $2 and n.estado = 'vigente'
        order by n.clase`,
      [porHora, fecha],
    );
    expect(nacidas).toEqual([
      { clase: 'dias', monto: '64.00' },
      { clase: 'horas_ordinarias', monto: '64.00' },
    ]);
  });

  it('si todos pidieron salir antes un sábado, avisa que se lo digan a la oficina, sin detener', async () => {
    const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const personas = [dias.presente(de.gente[4]!, { medioDia: true, causaDelDiaIncompleto: 'acordado' })];
    const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha: '2026-03-14', personas });

    const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const codigos = (respuesta.cuerpo.avisos as { codigo: string }[]).map((a) => a.codigo);
    expect(codigos).toContain('todos_pidieron_salir_antes');
  });

  it('quien aprueba ve cuántos quedaron con la jornada normal del sábado', async () => {
    const ficha = await de.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/cambios-desde-la-ultima`);

    expect(ficha.estado, JSON.stringify(ficha.cuerpo)).toBe(200);
    const sabado = (ficha.cuerpo.cambios as { dia?: { fecha: string; jornadaNormal?: number } }[]).find(
      (c) => c.dia?.fecha === SABADO,
    );
    expect(sabado?.dia?.jornadaNormal).toBe(2);
  });

  it('solo se ofrece en sábado', async () => {
    const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const personas = [dias.presente(de.gente[3]!, normal)];
    const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha: '2026-03-09', personas });

    const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(respuesta.cuerpo.error.mensaje).toBe('«Así es nuestro sábado» solo va en un día sábado.');
  });
});
