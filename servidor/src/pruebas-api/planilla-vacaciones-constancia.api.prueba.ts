/** GOCE-1c: la constancia de vacaciones para firma o huella, desde la planilla de vacaciones y desde el goce. */
import { beforeAll, describe, expect, it } from 'vitest';
import { paginasDelPdf } from '../modulos/planilla/infraestructura/pdf/texto-del-pdf.soporte.js';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/vacaciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let contabilidad: ContabilidadDePlanilla;
let goceId: string;
let planillaId: string;

const deLaPlanilla = (id: string) => cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/constancias-de-vacaciones.pdf`);
const delGoce = (id: string) => cuenta.propietario.get(`${RUTA}/${id}/constancia.pdf`);

const texto = (cuerpo: unknown): string =>
  paginasDelPdf(cuerpo as Buffer)
    .flat()
    .join(' ')
    .replace(/\s+/g, ' ');

const emisiones = () =>
  comoPropietario<{ impresiones: number }>(
    `select e.impresiones from planilla.emisiones_de_constancia e
       join planilla.recibos r on r.id = e.recibo_id where r.planilla_id = $1`,
    [planillaId],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Constancias de goce', usuario: 'propietarioconstgoce', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(500, { tipoDePago: 'sueldo', salarioBase: '4200', unidadDelSalario: 'mes' }),
  );
  escenario = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  contabilidad = await armarContabilidadDePlanilla(entorno, { cuenta, escenario }, { nombre: 'Constancias' });
  const registrado = await cuenta.propietario.post(RUTA, {
    trabajadorId: escenario.trabajadorId,
    primerDia: '2026-03-12',
    diasHabiles: '3',
    pago: 'planilla',
  });
  expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
  goceId = registrado.cuerpo.novedadId;
}, 120_000);

describe('la constancia de vacaciones', () => {
  it('antes de la planilla ya se puede imprimir desde el goce, sin dinero', async () => {
    const impresa = await delGoce(goceId);

    expect(impresa.estado, JSON.stringify(impresa.cuerpo)).toBe(200);
    expect(impresa.cabeceras['content-type']).toBe('application/pdf');
    const leido = texto(impresa.cuerpo);
    expect(leido).toContain('CONSTANCIA DE VACACIONES');
    expect(leido).toContain('jueves 12/03/2026');
    expect(leido).toContain('sábado 14/03/2026');
    expect(leido).toContain('lunes 16/03/2026');
    expect(leido).toContain('Firma o huella del trabajador');
    expect(leido).not.toContain('Q ');
  });

  it('la planilla sin calcular no tiene a quién darla y una que no es de vacaciones la rechaza', async () => {
    const creada = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      tipo: 'vacaciones',
      desde: '2026-03-12',
      hasta: '2026-03-12',
    });
    planillaId = creada.cuerpo.id;
    expect((await deLaPlanilla(planillaId)).cuerpo.error.codigo).toBe('planilla_sin_goces');

    const ordinaria = await crearPlanillaDeLaSemana(cuenta, escenario, 2);
    expect((await deLaPlanilla(ordinaria.id)).cuerpo.error.codigo).toBe('constancia_solo_de_vacaciones');
  });

  it('aprobada, la primera es el original y la segunda dice reimpresión', async () => {
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect((await deLaPlanilla(planillaId)).estado).toBe(200);
    expect(await emisiones()).toEqual([]);
    const aprobada = await contabilidad.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const original = texto((await deLaPlanilla(planillaId)).cuerpo);
    const copia = texto((await delGoce(goceId)).cuerpo);

    expect(original).toContain('En la planilla de vacaciones');
    expect(original).not.toContain('Reimpresión');
    expect(copia).toContain('Reimpresión');
    expect(await emisiones()).toEqual([{ impresiones: 2 }]);
  });

  it('con grupo semanal no avisa de que se le paga por mes', async () => {
    const recibos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`);
    const codigos = recibos.cuerpo[0].avisos.map(({ codigo }: { codigo: string }) => codigo);

    expect(codigos).not.toContain('periodo_de_pago_mayor_al_legal');
  });

  it('el recibo de pago dice de qué goce es la línea', async () => {
    const recibos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf`);

    const leido = texto(recibos.cuerpo);
    expect(leido).toContain('3 días de trabajo');
    expect(leido).toContain('Vacaciones del 12/03/2026 al 14/03/2026');
  });

  it('no dice que regresa un sábado quien no lo trabaja, y la reimpresión no cambia con otro goce ni asueto', async () => {
    const registrado = await cuenta.propietario.post(RUTA, {
      trabajadorId: escenario.trabajadorId,
      primerDia: '2026-06-18',
      diasHabiles: '2',
      pago: 'planilla',
      sabadoNoSeTrabaja: true,
      observaciones: 'Trabaja de lunes a viernes',
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    const original = texto((await delGoce(registrado.cuerpo.novedadId)).cuerpo);
    expect(original).toContain('lunes 22/06/2026');
    expect(original).not.toContain('sábado 20/06/2026');

    const asueto = await cuenta.propietario.post('/api/planilla/asuetos-de-empresa', {
      nombre: 'Feria de la finca',
      repeticion: 'unica',
      fecha: '2026-06-22',
      medioDia: false,
      localidadId: null,
    });
    expect(asueto.estado, JSON.stringify(asueto.cuerpo)).toBe(201);
    const otro = await cuenta.propietario.post(RUTA, {
      trabajadorId: escenario.trabajadorId,
      primerDia: '2026-06-01',
      diasHabiles: '1',
      pago: 'planilla',
      observaciones: 'Lo pidió el trabajador',
    });
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(201);

    expect(texto((await delGoce(registrado.cuerpo.novedadId)).cuerpo)).toBe(original);
  });

  it('un goce anulado ya no tiene constancia', async () => {
    const otro = await cuenta.propietario.post(RUTA, {
      trabajadorId: escenario.trabajadorId,
      primerDia: '2026-05-04',
      diasHabiles: '1',
      pago: 'planilla',
      observaciones: 'Lo pidió el trabajador',
    });
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(201);
    await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${otro.cuerpo.novedadId}/anular`, {});

    expect((await delGoce(otro.cuerpo.novedadId)).estado).toBe(404);
  });
});

describe('la fecha de pago de una planilla de vacaciones', () => {
  it('se cambia en borrador y arrastra el devengo y el mes del IGSS; aprobada ya no', async () => {
    const creada = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: escenario.grupoDePagoId,
      tipo: 'vacaciones',
      desde: '2026-07-06',
      hasta: '2026-07-06',
    });
    const cambiar = (id: string) =>
      cuenta.propietario.put(`${RUTA_DE_PLANILLAS}/${id}/fecha-de-pago`, { fechaDePago: '2026-06-30' });

    const cambiada = await cambiar(creada.cuerpo.id);

    expect(cambiada.estado, JSON.stringify(cambiada.cuerpo)).toBe(200);
    expect(cambiada.cuerpo).toMatchObject({
      fechaDePago: '2026-06-30',
      fechaDeDevengo: '2026-06-30',
      mesDeSeguridadSocial: '2026-06-01',
    });
    expect((await cambiar(planillaId)).cuerpo.error.codigo).toBe('planilla_no_editable');
  });
});
