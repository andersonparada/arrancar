import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { nuevaPersona } from './planilla-trabajadores.soporte.js';
import {
  anotarJornada,
  crearCuadrilla,
  cuadrillaPropia,
  dosPersonas,
  RUTA_DE_CUADRILLAS,
  RUTA_DE_JORNADAS,
} from './planilla-cuadrillas.soporte.js';

/** El alcance por localidad y grupo, y las cuadrillas de contratista (PL-CU). */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let contratistaId: string;
let jornadaDelContratista: string;
let jornadaPropia: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance de cuadrillas',
    usuario: 'propietarioalcancecuad',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const propia = await crearCuadrilla(cuenta, cuadrillaPropia(escenario));
  contratistaId = await crearCuadrilla(cuenta, {
    nombre: 'Fumigación externa',
    clase: 'contratista',
    localidadId: escenario.localidadId,
    contratistaTerceroId: await nuevaPersona(cuenta, { esProveedor: true }),
    contratoEscrito: false,
    mediosPropios: false,
    empresaDirigeElTrabajo: true,
    documentoDeCobro: 'factura_especial',
    tarifaDiaria: '100',
    vigenteDesde: '2026-03-02',
  });
  const comun = { localidadId: escenario.localidadId, fecha: '2026-03-03' };
  jornadaPropia = await anotarJornada(cuenta, { ...comun, cuadrillaId: propia });
  jornadaDelContratista = await anotarJornada(cuenta, { ...comun, cuadrillaId: contratistaId });
});

describe('alcance y contratistas', () => {
  it('sin acceso a la localidad no se ve ni se reparte nada', async () => {
    const sinAcceso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Localidad',
      permisos: [
        'planilla.cuadrillas.ver',
        'planilla.jornadas-de-cuadrilla.ver',
        'planilla.jornadas-de-cuadrilla.repartir',
      ],
    });

    const cuadrillas = await sinAcceso.get(RUTA_DE_CUADRILLAS);
    const reparto = await sinAcceso.put(`${RUTA_DE_JORNADAS}/${jornadaPropia}/reparto`, {
      repartidaEn: null,
      asistentes: dosPersonas(escenario),
    });

    expect(cuadrillas.cuerpo).toEqual([]);
    expect(reparto.estado).toBe(404);
  });

  it('la jornada de un contratista no se reparte y lleva lo que debería cobrar', async () => {
    const jornada = await cuenta.propietario.get(`${RUTA_DE_JORNADAS}/${jornadaDelContratista}`);
    const reparto = await cuenta.propietario.put(`${RUTA_DE_JORNADAS}/${jornadaDelContratista}/reparto`, {
      repartidaEn: null,
      asistentes: dosPersonas(escenario),
    });

    expect(jornada.cuerpo).toMatchObject({ situacion: 'de_contratista', montoEsperado: '200.00' });
    expect(reparto.cuerpo.error.codigo).toBe('jornada_de_contratista');
  });

  it('el reporte y la contingencia dicen lo del contratista, y el Excel del reporte sale', async () => {
    const periodo = 'desde=2026-03-01&hasta=2026-03-31';
    const reporte = await cuenta.propietario.get(`/api/planilla/reportes/cuadrillas?${periodo}`);
    const contingencia = await cuenta.propietario.get(`/api/planilla/reportes/contingencia-laboral?${periodo}`);
    const excel = await cuenta.propietario.get(`/api/planilla/reportes/cuadrillas/exportar?${periodo}`);

    expect(reporte.cuerpo.totales).toMatchObject({ montoEsperado: '200.00' });
    expect(JSON.stringify(contingencia.cuerpo)).toContain('posible_intermediario');
    expect(excel.estado).toBe(200);
  });
});
