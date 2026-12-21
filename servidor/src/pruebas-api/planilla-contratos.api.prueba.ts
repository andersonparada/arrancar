import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  rastroDe,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;

const ESCRITO = { contratoEscrito: true, fechaDeCelebracion: '2026-03-02' };

/** Da de alta a una persona nueva con los cambios de la relación y devuelve la respuesta. */
async function altaConRelacion(relacion: Record<string, unknown>) {
  const terceroId = await nuevaPersona(cuenta);
  return cuenta.propietario.post(RUTA, altaDeTrabajador({ ...escenario, terceroId }, { relacion }));
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Contratos y antigüedad',
    usuario: 'propietariocontratos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
});

describe('contrato de la relación (§23.3)', () => {
  it('un plazo fijo por hecho pide la descripción del hecho (400) y con ella queda guardado', async () => {
    const porHecho = { tipoDeContrato: 'plazo_fijo', modalidadDelPlazo: 'hecho' };

    const sin = await altaConRelacion(porHecho);
    const con = await altaConRelacion({ ...porHecho, descripcionDelHecho: 'Fin de la cosecha de tabaco 2026' });

    expect(sin.estado).toBe(400);
    expect(sin.cuerpo.error.codigo).toBe('descripcion_del_hecho_requerida');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    expect(con.cuerpo.relaciones[0]).toMatchObject({
      modalidadDelPlazo: 'hecho',
      descripcionDelHecho: 'Fin de la cosecha de tabaco 2026',
      antiguedadDesde: '2026-03-02',
    });
  });

  it('la antigüedad se propone desde el inicio y no puede pedirse posterior a él', async () => {
    const posterior = await altaConRelacion({ antiguedadDesde: '2026-03-03' });
    const anterior = await altaConRelacion({
      antiguedadDesde: '2025-01-15',
      motivoDeLaAntiguedad: 'Trabajaba antes del sistema',
    });

    expect(posterior.estado).toBe(400);
    expect(anterior.cuerpo.relaciones[0].antiguedadDesde).toBe('2025-01-15');
  });

  it('una antigüedad distinta de la propuesta sin motivo se rechaza (400) y con motivo deja rastro', async () => {
    const sin = await altaConRelacion({ antiguedadDesde: '2025-01-15' });
    const corto = await altaConRelacion({ antiguedadDesde: '2025-01-15', motivoDeLaAntiguedad: 'corto' });
    const con = await altaConRelacion({
      antiguedadDesde: '2025-01-15',
      motivoDeLaAntiguedad: 'Carga inicial de la finca',
    });

    expect([sin.estado, corto.estado]).toEqual([400, 400]);
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    const rastro = (await rastroDe('planilla.trabajadores', con.cuerpo.trabajador.id)).find(
      (fila) => fila.accion === 'corregir',
    );
    expect(rastro?.anterior).toMatchObject({ antiguedadDesde: '2026-03-02', antiguedadElegida: '2025-01-15' });
  });

  it('un contrato escrito sin enviar a la DGT avisa y registrar el envío quita el aviso', async () => {
    const creada = await altaConRelacion({ ...ESCRITO, fechaDeInicio: '2026-01-05', fechaDeCelebracion: '2026-01-05' });
    const { id: trabajadorId } = creada.cuerpo.trabajador;
    const relacionId = creada.cuerpo.relaciones[0].id;
    expect(creada.cuerpo.avisos).toContain('contrato_sin_enviar_a_dgt');

    const enviada = await cuenta.propietario.put(`${RUTA}/${trabajadorId}/relaciones/${relacionId}/papeles`, {
      fechaDeEnvioADgt: '2026-01-12',
    });

    expect(enviada.estado, JSON.stringify(enviada.cuerpo)).toBe(200);
    expect(enviada.cuerpo.relaciones[0].fechaDeEnvioADgt).toBe('2026-01-12');
    expect(enviada.cuerpo.avisos).not.toContain('contrato_sin_enviar_a_dgt');
  });

  it('la constancia del contrato verbal solo se anota si el contrato no es escrito (400)', async () => {
    const verbal = await altaConRelacion({ fechaDeInicio: '2026-03-02' });
    const escrito = await altaConRelacion(ESCRITO);
    const ruta = (ficha: typeof verbal) =>
      `${RUTA}/${ficha.cuerpo.trabajador.id}/relaciones/${ficha.cuerpo.relaciones[0].id}/papeles`;

    const bien = await cuenta.propietario.put(ruta(verbal), { constanciaVerbalEntregadaEn: '2026-03-05' });
    const mal = await cuenta.propietario.put(ruta(escrito), { constanciaVerbalEntregadaEn: '2026-03-05' });

    expect(bien.estado, JSON.stringify(bien.cuerpo)).toBe(200);
    expect(bien.cuerpo.relaciones[0].constanciaVerbalEntregadaEn).toBe('2026-03-05');
    expect(mal.estado).toBe(400);
  });

  it('el envío de una modificación a la DGT se anota en la condición, también con recibos', async () => {
    const creada = await altaConRelacion(ESCRITO);
    const condicion = creada.cuerpo.condiciones[0];

    const anotada = await cuenta.propietario.put(`/api/planilla/condiciones/${condicion.id}/envio-a-dgt`, {
      fechaDeEnvioADgt: '2026-03-20',
    });
    const anterior = await cuenta.propietario.put(`/api/planilla/condiciones/${condicion.id}/envio-a-dgt`, {
      fechaDeEnvioADgt: '2026-03-01',
    });

    expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBe(200);
    expect(anotada.cuerpo.condiciones[0].fechaDeEnvioADgt).toBe('2026-03-20');
    expect(anterior.estado).toBe(400);
  });
});

describe('corregir la antigüedad (§23.7.5)', () => {
  it('pide motivo, cambia la fecha y deja el antes en la auditoría', async () => {
    const creada = await altaConRelacion({});
    const { id: trabajadorId } = creada.cuerpo.trabajador;
    const ruta = `${RUTA}/${trabajadorId}/relaciones/${creada.cuerpo.relaciones[0].id}/antiguedad`;

    const sinMotivo = await cuenta.propietario.put(ruta, { antiguedadDesde: '2025-06-01', motivo: '' });
    const posterior = await cuenta.propietario.put(ruta, {
      antiguedadDesde: '2026-04-01',
      motivo: 'Error de digitación',
    });
    const corregida = await cuenta.propietario.put(ruta, {
      antiguedadDesde: '2025-06-01',
      motivo: 'Trabajó antes con otro contrato',
    });

    expect(sinMotivo.estado).toBe(400);
    expect(posterior.estado).toBe(400);
    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
    expect(corregida.cuerpo.relaciones[0].antiguedadDesde).toBe('2025-06-01');
    const rastro = (await rastroDe('planilla.trabajadores', trabajadorId)).find((fila) => fila.accion === 'corregir');
    expect(rastro?.anterior.antiguedadDesde).toBe('2026-03-02');
  });

  it('un reingreso sin finiquito hereda la antigüedad de la relación anterior', async () => {
    const creada = await altaConRelacion({ fechaDeInicio: '2026-03-02' });
    const { id } = creada.cuerpo.trabajador;
    await cuenta.propietario.post(`${RUTA}/${id}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: '2026-06-30',
      causaDeFin: 'fin_de_plazo_u_obra',
    });

    const reingreso = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
      relacion: {
        ...altaDeTrabajador(escenario).relacion,
        fechaDeInicio: '2027-01-11',
        fechaDeFinEstimada: '2027-04-30',
      },
      condicion: altaDeTrabajador(escenario).condicion,
    });

    expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
    const nueva = reingreso.cuerpo.relaciones.find((r: { fechaDeInicio: string }) => r.fechaDeInicio === '2027-01-11');
    expect(nueva.antiguedadDesde).toBe('2026-03-02');
  });

  it('un reingreso no puede cortar la antigüedad heredada sin motivo, y con motivo queda en la auditoría', async () => {
    const creada = await altaConRelacion({ fechaDeInicio: '2026-03-02' });
    const { id } = creada.cuerpo.trabajador;
    await cuenta.propietario.post(`${RUTA}/${id}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: '2026-06-30',
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    const cuerpo = (relacion: Record<string, unknown>) => ({
      relacion: {
        ...altaDeTrabajador(escenario).relacion,
        fechaDeInicio: '2027-01-11',
        fechaDeFinEstimada: '2027-04-30',
        ...relacion,
      },
      condicion: altaDeTrabajador(escenario).condicion,
    });

    const sin = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, cuerpo({ antiguedadDesde: '2027-01-11' }));
    const con = await cuenta.propietario.post(
      `${RUTA}/${id}/relaciones`,
      cuerpo({ antiguedadDesde: '2027-01-11', motivoDeLaAntiguedad: 'Acuerdo de empezar de cero por escrito' }),
    );

    expect(sin.estado).toBe(400);
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(200);
    const rastro = (await rastroDe('planilla.trabajadores', id)).find((fila) => fila.accion === 'corregir');
    expect(rastro?.anterior).toMatchObject({ antiguedadDesde: '2026-03-02', antiguedadElegida: '2027-01-11' });
  });
});
