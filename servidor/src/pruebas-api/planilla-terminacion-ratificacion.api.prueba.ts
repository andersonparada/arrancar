import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario, rastroDe } from './planilla-trabajadores.soporte.js';
import type { EscenarioDeTrabajadores } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let verYEditar: ClienteApi;

const RUTA = '/api/planilla/trabajadores';
const RATIFICACION = { fecha: '2026-12-03', acta: 'IGT-2026-0457' };
const CLAVE = '/api/configuracion/planilla.terminacion.exigir_ratificacion_de_renuncia';

async function nuevoTrabajador(): Promise<string> {
  const alta = await cuenta.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return alta.cuerpo.trabajador.id as string;
}

const terminar = (id: string, cuerpo: Record<string, unknown>) =>
  cuenta.propietario.post(`${RUTA}/${id}/terminar`, {
    fechaDeFin: '2026-12-01',
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    ...cuerpo,
  });

async function exigirRatificacion(valor: boolean): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  if (valor) await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor: true, motivo: 'Prueba' });
  else await entorno.soporte.delete(`${CLAVE}?nivel=empresa&motivo=Prueba`);
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ratificacion de renuncia',
    usuario: 'propietarioratificacion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  verYEditar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Ver',
    apellidos: 'Yeditar',
    permisos: [
      'planilla.trabajadores.ver',
      'planilla.trabajadores.editar',
      'planilla.embarazo-y-lactancia.ver',
      'planilla.embarazo-y-lactancia.editar',
      'empresas.localidades.ver-todas',
      'planilla.grupos-de-pago.ver-todos',
    ],
  });
});

describe('la ratificación de la renuncia ante la Inspección General de Trabajo', () => {
  it('es opcional, queda en la relación y la auditoría guarda la versión de los textos aceptados', async () => {
    const id = await nuevoTrabajador();

    const respuesta = await terminar(id, { causaDeFin: 'renuncia', ratificacion: RATIFICACION });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.relaciones[0]).toMatchObject({
      renunciaRatificadaEn: '2026-12-03',
      actaDeRatificacion: 'IGT-2026-0457',
    });
    const cierre = (await rastroDe('planilla.trabajadores', id)).find(({ accion }) => accion === 'cerrar');
    expect(cierre?.anterior).toMatchObject({
      confirmoSinInamovilidad: true,
      versionDeLaCasillaDeInamovilidad: 'inamovilidad-2026-12-16',
      versionDeLaCasillaDeRenuncia: 'renuncia-2026-12-16',
    });
  });

  it('sin ratificación la renuncia pasa, y un despido con ratificación se rechaza', async () => {
    const libre = await nuevoTrabajador();
    const despido = await nuevoTrabajador();

    const sin = await terminar(libre, { causaDeFin: 'mutuo_acuerdo' });
    const mal = await terminar(despido, { causaDeFin: 'despido_justificado', ratificacion: RATIFICACION });

    expect(sin.estado, JSON.stringify(sin.cuerpo)).toBe(200);
    expect(sin.cuerpo.relaciones[0]).toMatchObject({ renunciaRatificadaEn: null, actaDeRatificacion: null });
    expect([mal.estado, mal.cuerpo.error.codigo]).toEqual([400, 'trabajador_invalido']);
  });

  it('con la configuración encendida la exige en toda renuncia y todo acuerdo, también en el lote', async () => {
    const individual = await nuevoTrabajador();
    const enLote = await nuevoTrabajador();
    await exigirRatificacion(true);

    const sin = await terminar(individual, { causaDeFin: 'renuncia' });
    const lote = await cuenta.propietario.post(`${RUTA}/terminar-en-lote`, {
      trabajadorIds: [enLote],
      fechaDeFin: '2026-12-01',
      causaDeFin: 'despido_injustificado',
      causasPorTrabajador: { [enLote]: 'renuncia' },
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });
    const con = await terminar(individual, { causaDeFin: 'renuncia', ratificacion: RATIFICACION });
    const despido = await terminar(enLote, { causaDeFin: 'despido_justificado' });
    await exigirRatificacion(false);

    expect(sin.cuerpo.error.codigo).toBe('ratificacion_de_renuncia_requerida');
    expect(lote.cuerpo.error.codigo).toBe('ratificacion_de_renuncia_requerida');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(200);
    expect(despido.estado, JSON.stringify(despido.cuerpo)).toBe(200);
  });
});

describe('el fin de la lactancia no baja de la ley', () => {
  it('rechaza un fin anterior a parto, 54 días de descanso y 10 meses, y deja alargarlo', async () => {
    const id = await nuevoTrabajador();
    const datos = {
      fechaDeAviso: '2026-06-01',
      fechaDeCertificacion: '2026-06-10',
      fechaProbableDeParto: '2026-09-01',
      fechaRealDeParto: '2026-09-01',
    };

    const corto = await verYEditar.post(`${RUTA}/${id}/embarazo-y-lactancia`, {
      ...datos,
      fechaFinDeLactancia: '2027-06-30',
    });
    const largo = await verYEditar.post(`${RUTA}/${id}/embarazo-y-lactancia`, {
      ...datos,
      fechaFinDeLactancia: '2027-09-01',
    });

    expect([corto.estado, corto.cuerpo.error.codigo]).toEqual([400, 'fin_de_lactancia_anterior_a_la_ley']);
    expect(largo.estado, JSON.stringify(largo.cuerpo)).toBe(201);
  });
});
