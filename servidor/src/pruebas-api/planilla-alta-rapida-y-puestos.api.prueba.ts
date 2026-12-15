import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  datosDePuesto,
  dpiValido,
  nuevaPersona,
  prepararEscenario,
  rastroDe,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const PUESTOS = '/api/planilla/puestos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let contador = 0;

/** Una persona del lote con un nombre que no se parece a ninguna otra. */
const persona = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  const letras = 'BCDFGHJKLMNPQRSTVWXZ';
  return {
    nombres: `${letras[contador % 20]}${letras[(contador * 7) % 20]}ar${contador}`,
    apellidos: `${letras[(contador * 3) % 20]}ol${contador * 11}`,
    dpi: null,
    nit: null,
    sexo: 'M',
    vecindadDepartamentoCodigo: '01',
    vecindadMunicipioCodigo: '01',
    fechaDeNacimiento: null,
    declaraMayoriaDeEdad: true,
    ...cambios,
  };
};

const lote = (personas: unknown[], claveDeIdempotencia = randomUUID()) => ({
  claveDeIdempotencia,
  localidadId: escenario.localidadId,
  puestoId: escenario.puestoId,
  grupoDePagoId: escenario.grupoDePagoId,
  fechaDeInicio: '2026-03-02',
  fechaDeFinEstimada: '2026-06-30',
  descripcionDelHecho: 'Fin de la cosecha de tabaco 2026',
  personas,
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alta rapida',
    usuario: 'propietarioaltarapida',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
});

describe('alta rápida por API', () => {
  it('da de alta a quien no tiene documento: sin IGSS, con datos incompletos y declarada su mayoría de edad', async () => {
    const respuesta = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([persona()]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [alta] = respuesta.cuerpo;
    expect(alta).toMatchObject({ datosIncompletos: true, posibleDuplicado: false });
    const ficha = (await cuenta.propietario.get(`${RUTA}/${alta.trabajadorId}`)).cuerpo;
    expect(ficha.trabajador).toMatchObject({
      afiliadoIgss: false,
      mayoriaDeclarada: true,
      formaDePago: 'efectivo',
      cuenta: null,
      motivoSinIgss: 'Alta rápida sin documento: el IGSS no recibe a nadie sin DPI',
    });
    expect(ficha.condiciones[0]).toMatchObject({ salarioBase: '110.00', vigenteDesde: '2026-03-02' });
    expect(
      (await cuenta.propietario.get(`${RUTA}?datosIncompletos=true`)).cuerpo.map((t: { id: string }) => t.id),
    ).toContain(alta.trabajadorId);
    expect((await rastroDe('planilla.trabajadores', alta.trabajadorId)).map((r) => r.accion)).toEqual(['crear']);
  });

  it('un puesto temporal sin tipo de contrato pide el hecho que da fin al contrato, por campo (§23.3)', async () => {
    const { descripcionDelHecho: _hecho, ...sinHecho } = lote([persona()]);
    const respuesta = await cuenta.propietario.post(`${RUTA}/alta-rapida`, sinHecho);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo).toMatchObject({
      error: { codigo: 'descripcion_del_hecho_requerida', detalles: { campo: 'descripcionDelHecho' } },
    });
  });

  it('con el hecho queda a plazo fijo por hecho', async () => {
    const respuesta = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([persona()]));
    const [alta] = respuesta.cuerpo as Array<{ trabajadorId: string }>;
    const [relacion] = await comoPropietario<{ tipo_de_contrato: string; modalidad_del_plazo: string }>(
      `select tipo_de_contrato, modalidad_del_plazo from planilla.relaciones_laborales where trabajador_id = $1`,
      [alta!.trabajadorId],
    );

    expect(relacion).toEqual({ tipo_de_contrato: 'plazo_fijo', modalidad_del_plazo: 'hecho' });
  });

  it('con DPI reutiliza a la persona de Terceros y no queda incompleta', async () => {
    const existente = await nuevaPersona(cuenta);
    const dpi = (await cuenta.propietario.get(`/api/terceros/${existente}`)).cuerpo.dpi;

    const respuesta = await cuenta.propietario.post(
      `${RUTA}/alta-rapida`,
      lote([persona({ dpi, fechaDeNacimiento: '1988-02-02', declaraMayoriaDeEdad: false })]),
    );

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo[0]).toMatchObject({ terceroId: existente, datosIncompletos: false });
  });

  it('avisa del posible duplicado por nombre, sexo y municipio, sin impedir el alta', async () => {
    const mismo = persona();
    await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([mismo]));

    const repetido = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([{ ...mismo, dpi: dpiValido(55555) }]));

    expect(repetido.estado).toBe(201);
    expect(repetido.cuerpo[0].posibleDuplicado).toBe(true);
  });

  it('es todo o nada: una persona menor de edad deshace todo el lote', async () => {
    const buena = persona();
    const menor = persona({ fechaDeNacimiento: '2012-01-01', declaraMayoriaDeEdad: false });

    const respuesta = await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([buena, menor]));

    expect(respuesta.estado).toBe(400);
    const guardadas = await comoPropietario('select 1 from terceros.terceros where nombres = $1', [buena.nombres]);
    expect(guardadas).toEqual([]);
  });

  it('el lote lleva de 1 a 200 personas', async () => {
    expect((await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([]))).estado).toBe(400);
    const demasiadas = Array.from({ length: 201 }, () => persona());
    expect((await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote(demasiadas))).estado).toBe(400);
  });

  it('completar la ficha y afiliarla deja su rastro y exige el motivo del cambio', async () => {
    const alta = (await cuenta.propietario.post(`${RUTA}/alta-rapida`, lote([persona()]))).cuerpo[0];
    const completada = await cuenta.propietario.put(`${RUTA}/${alta.trabajadorId}/completar`, {
      fechaDeNacimiento: '1991-03-03',
      estadoCivil: 'soltero',
    });
    const sinMotivo = await cuenta.propietario.put(`${RUTA}/${alta.trabajadorId}/afiliacion`, {
      afiliadoIgss: true,
      numeroDeAfiliacion: null,
      motivoSinIgss: null,
      motivo: 'corto',
    });
    const afiliada = await cuenta.propietario.put(`${RUTA}/${alta.trabajadorId}/afiliacion`, {
      afiliadoIgss: true,
      numeroDeAfiliacion: null,
      motivoSinIgss: null,
      motivo: 'Se inscribió a la empresa en el IGSS',
    });

    expect(completada.cuerpo.trabajador).toMatchObject({ fechaDeNacimiento: '1991-03-03', estadoCivil: 'soltero' });
    expect(sinMotivo.estado).toBe(400);
    expect(afiliada.cuerpo.trabajador.afiliadoIgss).toBe(true);
    expect((await rastroDe('planilla.trabajadores', alta.trabajadorId)).map((r) => r.accion)).toEqual([
      'crear',
      'corregir',
      'corregir',
    ]);
  });
});

describe('aplicar el puesto a las condiciones vigentes', () => {
  /** Un puesto propio con dos trabajadores vigentes, uno con su salario ajustado. */
  async function puestoConDosTrabajadores() {
    const n = 100 + (contador += 1);
    const puesto = await cuenta.propietario.post(PUESTOS, datosDePuesto(n));
    const propio = { ...escenario, puestoId: puesto.cuerpo.id };
    const uno = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador({ ...propio, terceroId: await nuevaPersona(cuenta) }),
    );
    const dos = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(
        { ...propio, terceroId: await nuevaPersona(cuenta) },
        { condicion: { ajustes: { salarioBase: '150' } } },
      ),
    );
    return { puestoId: puesto.cuerpo.id as string, n, uno: uno.cuerpo, dos: dos.cuerpo };
  }

  it('lista las condiciones vigentes y las ajustadas vienen marcadas', async () => {
    const { puestoId } = await puestoConDosTrabajadores();

    const vigentes = await cuenta.propietario.get(`${PUESTOS}/${puestoId}/condiciones-vigentes?fecha=2026-04-01`);

    expect(vigentes.cuerpo.map((v: { condicion: { ajustada: boolean } }) => v.condicion.ajustada).sort()).toEqual([
      false,
      true,
    ]);
    expect(vigentes.cuerpo[0]).toHaveProperty('trabajadorNombre');
  });

  it('cambia el salario del puesto y lo lleva a las condiciones elegidas en una sola transacción', async () => {
    const { puestoId, n, uno, dos } = await puestoConDosTrabajadores();
    const actual = (await cuenta.propietario.get(`${PUESTOS}/${puestoId}`)).cuerpo;
    await cuenta.propietario.put(
      `${PUESTOS}/${puestoId}`,
      datosDePuesto(n, { salarioBase: '130', conceptos: actual.conceptos }),
    );
    const ids = [uno.condiciones[0].id, dos.condiciones[0].id];

    const aplicada = await cuenta.propietario.post(`${PUESTOS}/${puestoId}/aplicar`, {
      vigenteDesde: '2026-05-04',
      claveDeIdempotencia: randomUUID(),
      condicionIds: ids,
    });

    expect(aplicada.cuerpo).toMatchObject({ aplicadas: 2 });
    for (const trabajador of [uno, dos]) {
      const condiciones = (await cuenta.propietario.get(`${RUTA}/${trabajador.trabajador.id}`)).cuerpo.condiciones;
      expect(condiciones.map((c: { salarioBase: string }) => c.salarioBase)).toEqual([
        '130.00',
        trabajador === uno ? '110.00' : '150.00',
      ]);
      expect(condiciones[1].vigenteHasta).toBe('2026-05-03');
    }
    const rastro = await rastroDe('planilla.puestos', puestoId);
    expect(rastro.map((r) => r.accion)).toEqual(['corregir', 'corregir']);
  });

  it('todo o nada: una condición ajena al puesto deshace la aplicación y no se aplica sin ver montos', async () => {
    const { puestoId, uno } = await puestoConDosTrabajadores();
    const otra = await puestoConDosTrabajadores();

    const mezclada = await cuenta.propietario.post(`${PUESTOS}/${puestoId}/aplicar`, {
      vigenteDesde: '2026-05-04',
      claveDeIdempotencia: randomUUID(),
      condicionIds: [uno.condiciones[0].id, otra.uno.condiciones[0].id],
    });
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Aplica',
      apellidos: 'SinMontos',
      permisos: ['planilla.puestos.aplicar', 'planilla.puestos.ver'],
    });
    const sinPermiso = await sinMontos.post(`${PUESTOS}/${puestoId}/aplicar`, {
      vigenteDesde: '2026-05-04',
      claveDeIdempotencia: randomUUID(),
      condicionIds: [uno.condiciones[0].id],
    });

    expect(mezclada.estado).toBe(400);
    expect((await cuenta.propietario.get(`${RUTA}/${uno.trabajador.id}`)).cuerpo.condiciones).toHaveLength(1);
    expect([sinPermiso.estado, sinPermiso.cuerpo.error.codigo]).toEqual([400, 'montos_sin_permiso']);
  });

  it('un puesto con condiciones no se elimina, solo se inactiva', async () => {
    const { puestoId } = await puestoConDosTrabajadores();

    const eliminado = await cuenta.propietario.delete(`${PUESTOS}/${puestoId}`);

    expect(eliminado.estado).toBe(409);
    expect((await cuenta.propietario.post(`${PUESTOS}/${puestoId}/inactivar`)).estado).toBe(200);
  });
});
