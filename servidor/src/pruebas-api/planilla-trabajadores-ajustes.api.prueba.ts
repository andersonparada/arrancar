import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  datosDePuesto,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const PUESTOS = '/api/planilla/puestos';
const VER_TODO = ['empresas.localidades.ver-todas', 'planilla.grupos-de-pago.ver-todos'];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let contador = 0;

const conPersonaNueva = async (propio = escenario) => ({ ...propio, terceroId: await nuevaPersona(cuenta) });

const codigos = (avisos: Array<{ codigo: string }> | undefined) => (avisos ?? []).map(({ codigo }) => codigo);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ajustes de trabajadores',
    usuario: 'propietarioajustestrabajadores',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
});

describe('la especie de alimentos del campo (C1)', () => {
  let especieId: string;
  let sueldoDelPuesto: Array<{ conceptoId: string; valor: string | null; cantidad: string | null }>;

  beforeAll(async () => {
    const concepto = await cuenta.propietario.post('/api/planilla/conceptos', {
      codigo: 'ESPECIE_PRUEBA',
      nombre: 'Alimentos de prueba',
      nombreEnRecibo: null,
      tipo: 'ingreso',
      naturaleza: 'especie_alimentos_campo',
      formaDeCalculo: 'monto_fijo',
      referenciaDeProductividad: null,
      valor: '50',
      proporcional: false,
      baseDePorcentaje: null,
      conceptosBaseIds: [],
      unidad: null,
      ordenEnRecibo: 400,
      imprimir: true,
      activo: true,
    });
    expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
    especieId = concepto.cuerpo.id;
    const puesto = (await cuenta.propietario.get(`${PUESTOS}/${escenario.puestoId}`)).cuerpo;
    sueldoDelPuesto = puesto.conceptos.map((c: { conceptoId: string; valor: string; cantidad: string }) => ({
      conceptoId: c.conceptoId,
      valor: c.valor,
      cantidad: c.cantidad,
    }));
  });

  const conEspecie = (consentimientoEn: string | null, ajustes: Record<string, unknown> = {}) => ({
    ajustes,
    conceptos: [
      ...sueldoDelPuesto.map((c) => ({ ...c, consentimientoEn: null })),
      { conceptoId: especieId, valor: '50', cantidad: null, consentimientoEn },
    ],
  });

  it('se asigna a una condición agrícola con la fecha del consentimiento (AAAA-MM-DD)', async () => {
    const alta = altaDeTrabajador(await conPersonaNueva(), { condicion: conEspecie('2026-03-02') });

    const respuesta = await cuenta.propietario.post(RUTA, alta);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const especie = respuesta.cuerpo.condiciones[0].conceptos.find(
      (c: { conceptoId: string }) => c.conceptoId === especieId,
    );
    expect(especie).toMatchObject({ valor: '50.0000', consentimientoEn: '2026-03-02' });
  });

  it('sin la fecha del consentimiento no se asigna', async () => {
    const alta = altaDeTrabajador(await conPersonaNueva(), { condicion: conEspecie(null) });

    const respuesta = await cuenta.propietario.post(RUTA, alta);

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([400, 'especie_no_admitida']);
  });

  it('en una actividad que no es agrícola no se admite aunque traiga la fecha', async () => {
    const alta = altaDeTrabajador(await conPersonaNueva(), {
      condicion: conEspecie('2026-03-02', { actividad: 'no_agricola' }),
    });

    const respuesta = await cuenta.propietario.post(RUTA, alta);

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([400, 'especie_no_admitida']);
  });
});

describe('quien no ve montos da de alta con el puesto, sin cambiar lo que cobra la persona (§21.2)', () => {
  it('no cambia el tipo de pago, la jornada ni los conceptos del puesto', async () => {
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Caporal',
      apellidos: 'SinMontos',
      permisos: [...VER_TODO, 'planilla.trabajadores.ver', 'planilla.trabajadores.crear'],
    });
    const intentos = [{ ajustes: { tipoDePago: 'sueldo' } }, { ajustes: { jornada: 'nocturna' } }, { conceptos: [] }];

    for (const condicion of intentos) {
      const alta = altaDeTrabajador(await conPersonaNueva(), { condicion });
      const respuesta = await sinMontos.post(RUTA, alta);
      expect([respuesta.estado, respuesta.cuerpo.error?.codigo], JSON.stringify(condicion)).toEqual([
        400,
        'montos_sin_permiso',
      ]);
    }
    const igual = await sinMontos.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    expect(igual.estado).toBe(201);
  });
});

describe('editar la ficha no cambia la afiliación al IGSS (§10.2)', () => {
  it('se cambia solo por su ruta, con motivo', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const { trabajador } = creado.cuerpo;
    const edicion = {
      terceroId: trabajador.terceroId,
      codigo: trabajador.codigo,
      sexo: trabajador.sexo,
      fechaDeNacimiento: trabajador.fechaDeNacimiento,
      nacionalidad: 'GT',
      vecindadDepartamentoCodigo: '01',
      vecindadMunicipioCodigo: '01',
      formaDePago: 'efectivo',
      hijos: 2,
      afiliadoIgss: true,
      numeroDeAfiliacion: '12345678',
      motivoSinIgss: null,
    };

    const editada = await cuenta.propietario.put(`${RUTA}/${trabajador.id}`, edicion);

    expect(editada.estado, JSON.stringify(editada.cuerpo)).toBe(200);
    expect(editada.cuerpo.trabajador).toMatchObject({
      hijos: 2,
      afiliadoIgss: false,
      numeroDeAfiliacion: null,
      motivoSinIgss: 'Trabajador de temporada sin afiliación',
    });
  });
});

describe('avisos al guardar la condición', () => {
  it('pago mensual del trabajo manual, salario bajo el mínimo y empresa sin inscribir', async () => {
    contador += 1;
    const mensual = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
      codigo: `MEN-${contador}`,
      nombre: `Mensual ${contador}`,
      periodicidad: 'mensual',
      fechaAncla: '2026-01-01',
      localidadId: null,
      activo: true,
    });
    const alta = altaDeTrabajador(
      { ...(await conPersonaNueva()), grupoDePagoId: mensual.cuerpo.id },
      { condicion: { ajustes: { salarioBase: '10' } } },
    );

    const respuesta = await cuenta.propietario.post(RUTA, alta);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(codigos(respuesta.cuerpo.avisosDeCondicion)).toEqual(
      expect.arrayContaining([
        'periodo_de_pago_mayor_al_legal',
        'salario_bajo_el_minimo',
        'empresa_no_inscrita_en_igss',
      ]),
    );
    expect(JSON.stringify(respuesta.cuerpo.avisosDeCondicion)).not.toMatch(/\d{2,}\.\d{2}/);
  });

  it('un salario bajo el mínimo no se avisa a quien no ve montos', async () => {
    const barato = await cuenta.propietario.post(PUESTOS, datosDePuesto(900 + contador, { salarioBase: '10' }));
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Aviso',
      apellidos: 'SinMontos',
      permisos: [...VER_TODO, 'planilla.trabajadores.ver', 'planilla.trabajadores.crear'],
    });
    const propio = { ...(await conPersonaNueva()), puestoId: barato.cuerpo.id as string };

    const respuesta = await sinMontos.post(RUTA, altaDeTrabajador(propio));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(codigos(respuesta.cuerpo.avisosDeCondicion)).not.toContain('salario_bajo_el_minimo');
  });
});

describe('idempotencia de operaciones masivas (§11 y §21.5)', () => {
  const lote = (claveDeIdempotencia: string, nombres: string) => ({
    claveDeIdempotencia,
    localidadId: escenario.localidadId,
    puestoId: escenario.puestoId,
    grupoDePagoId: escenario.grupoDePagoId,
    fechaDeInicio: '2026-03-02',
    fechaDeFinEstimada: '2026-06-30',
    descripcionDelHecho: 'Fin de la cosecha de tabaco 2026',
    personas: [
      {
        nombres,
        apellidos: 'Reintento',
        dpi: null,
        nit: null,
        sexo: 'M',
        vecindadDepartamentoCodigo: '01',
        vecindadMunicipioCodigo: '01',
        fechaDeNacimiento: null,
        declaraMayoriaDeEdad: true,
      },
    ],
  });

  it('reintentar el alta rápida con la misma clave no da de alta otra vez a la persona', async () => {
    const clave = randomUUID();
    const nombres = `Zacarias${Date.now()}`;

    const primera = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote(clave, nombres));
    const reintento = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote(clave, nombres));

    expect(primera.estado).toBe(201);
    expect(reintento.estado).toBe(201);
    expect(reintento.cuerpo).toEqual(primera.cuerpo);
    expect(await comoPropietario('select 1 from terceros.terceros where nombres = $1', [nombres])).toHaveLength(1);
  });

  it('la clave es obligatoria y no sirve para otra operación', async () => {
    const sinClave = { ...lote(randomUUID(), 'Sin'), claveDeIdempotencia: undefined };
    expect((await cuenta.propietario.post(`${RUTA}/alta-rapida`, sinClave)).estado).toBe(400);

    const clave = randomUUID();
    await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote(clave, `Otro${Date.now()}`));
    const otra = await cuenta.propietario.post(`${PUESTOS}/${escenario.puestoId}/aplicar`, {
      vigenteDesde: '2026-05-04',
      claveDeIdempotencia: clave,
      condicionIds: [randomUUID()],
    });
    expect(otra.estado).toBe(409);
  });

  it('reintentar aplicar el puesto con la misma clave devuelve lo aplicado sin repetirlo', async () => {
    contador += 1;
    const puesto = await cuenta.propietario.post(PUESTOS, datosDePuesto(500 + contador));
    const propio = { ...(await conPersonaNueva()), puestoId: puesto.cuerpo.id as string };
    const alta = await cuenta.propietario.post(RUTA, altaDeTrabajador(propio));
    const cuerpo = {
      vigenteDesde: '2026-05-04',
      claveDeIdempotencia: randomUUID(),
      condicionIds: [alta.cuerpo.condiciones[0].id],
    };

    const primera = await cuenta.propietario.post(`${PUESTOS}/${puesto.cuerpo.id}/aplicar`, cuerpo);
    const reintento = await cuenta.propietario.post(`${PUESTOS}/${puesto.cuerpo.id}/aplicar`, cuerpo);

    expect(primera.cuerpo).toMatchObject({ aplicadas: 1 });
    expect(reintento.cuerpo).toEqual(primera.cuerpo);
    const ficha = (await cuenta.propietario.get(`${RUTA}/${alta.cuerpo.trabajador.id}`)).cuerpo;
    expect(ficha.condiciones).toHaveLength(2);
  });
});
