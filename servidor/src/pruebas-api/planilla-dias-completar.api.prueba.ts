import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { crearPuesto, usuarioDeLocalidades } from './planilla-cuadrillas-revision.soporte.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import { correccion, corregir } from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

/** PL-DIA-6b: completar precios y cantidades pendientes. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let conSueldo: string;

const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);
const codigos = ({ avisos }: { avisos: { codigo: string }[] }) => avisos.map(({ codigo }) => codigo);

async function guardado(cuerpo: unknown) {
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { diaId: string; avisos: { codigo: string }[] };
}

const ponerPrecio = (
  cliente: ClienteApi,
  formaDeLaborId: string,
  { precio, vigenteDesde = '2026-03-02' }: { precio: string; vigenteDesde?: string },
) =>
  cliente.post('/api/planilla/precios-de-labor', {
    formaDeLaborId,
    localidadId: null,
    precio,
    vigenteDesde,
    motivo: 'Precio de la temporada',
    acuerdoFirmadoEn: null,
  });

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día completado', 'propietariodiacompletado');
  const puestoId = await crearPuesto(de.cuenta, { tipoDePago: 'sueldo', salarioBase: '4500', unidadDelSalario: 'mes' });
  [conSueldo] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
}, 120_000);

describe('completar lo pendiente', () => {
  it('al poner el precio se completan las anotaciones que lo esperaban, y la cantidad al corregir', async () => {
    const forma = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'saco' });
    const [conCantidad, sinCantidad] = [de.gente[1]!, de.gente[2]!];
    const cuerpo = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-02',
      personas: [dias.presente(conCantidad), dias.presente(sinCantidad)],
      tarjetas: [
        dias.tarjeta(forma, [conCantidad, sinCantidad], {
          renglones: [{ persona: conCantidad, cantidad: '5' }, { persona: sinCantidad }],
        }),
      ],
    });
    const { diaId } = await guardado(cuerpo);
    const antes = await atencion.pendientes(de.cuenta.propietario);
    expect(antes.precios.find((p) => p.formaDeLaborId === forma)).toMatchObject({ personas: 2, cantidad: '5.00' });
    expect(antes.porAtender).toContainEqual(expect.objectContaining({ tipo: 'sin_cantidad' }));

    const puesto = await ponerPrecio(de.cuenta.propietario, forma, { precio: '7.50' });

    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
    expect(codigos(puesto.cuerpo)).toContain('pendientes_completados');
    expect(await atencion.novedadesDelDia(diaId)).toMatchObject([
      { trabajador_id: conCantidad, clase: 'unidades', cantidad: '5.00', precio: '7.5000' },
    ]);
    expect((await atencion.pendientes(de.cuenta.propietario)).precios.map((p) => p.formaDeLaborId)).not.toContain(
      forma,
    );

    const completo = correccion(cuerpo, {
      tarjetas: [
        dias.tarjeta(forma, [conCantidad, sinCantidad], {
          renglones: [
            { persona: conCantidad, cantidad: '5' },
            { persona: sinCantidad, cantidad: '3' },
          ],
        }),
      ],
    });
    const corregido = await corregir(de.cuenta.propietario, diaId, completo);
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(await atencion.novedadesDelDia(diaId)).toHaveLength(2);
  }, 60_000);

  it('quien no ve la otra finca completa lo suyo y solo se entera de cuántas quedan', async () => {
    const forma = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'manojo' });
    const otraFinca = (await prepararEscenario(de.cuenta)).localidadId;
    const persona = de.gente[3]!;
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        localidadId: otraFinca,
        fecha: '2026-03-03',
        personas: [dias.presente(persona)],
        tarjetas: [dias.tarjeta(forma, [persona], { renglones: [{ persona, cantidad: '2' }] })],
      }),
    );
    const deUnaFinca = await usuarioDeLocalidades(entorno, de.cuenta, {
      nombre: 'Precios',
      permisos: ['planilla.labores.ver', 'planilla.precios-de-labor.ver', 'planilla.precios-de-labor.crear'],
      localidadIds: [de.escenario.localidadId],
    });

    const puesto = await ponerPrecio(deUnaFinca, forma, { precio: '3' });

    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
    expect(codigos(puesto.cuerpo)).toEqual(expect.arrayContaining(['pendientes_fuera_de_alcance']));
    expect(codigos(puesto.cuerpo)).not.toContain('pendientes_completados');
    expect(JSON.stringify(puesto.cuerpo)).not.toContain(otraFinca);
    expect(await atencion.novedadesDelDia(diaId)).toEqual([]);
  }, 60_000);

  it('a quien tiene sueldo no se le pide precio en una labor por hora sin horas extra', async () => {
    const porHora = await dias.crearForma(de.cuenta, { forma: 'hora', usaJornalDeLaPersona: false });

    const respuesta = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-04',
        personas: [dias.presente(conSueldo)],
        tarjetas: [dias.tarjeta(porHora, [conSueldo], { renglones: [{ persona: conSueldo, horas: '4' }] })],
      }),
    );

    expect(codigos(respuesta)).not.toContain('sin_precio');
    expect((await atencion.pendientes(de.cuenta.propietario)).precios.map((p) => p.formaDeLaborId)).not.toContain(
      porHora,
    );
  });
});

describe('el precio hacia atrás', () => {
  it('entra para lo que sigue pendiente, sin tocar lo ya pagado desde el precio siguiente', async () => {
    const forma = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'caja' });
    const persona = de.gente[6]!;
    const anotar = async (fecha: string, cantidad: string) =>
      guardado(
        dia({
          cuadrillaId: await nueva(),
          fecha,
          personas: [dias.presente(persona)],
          tarjetas: [dias.tarjeta(forma, [persona], { renglones: [{ persona, cantidad }] })],
        }),
      );
    const pagado = await anotar('2026-03-06', '2');
    const pendiente = await anotar('2026-03-05', '3');
    expect((await ponerPrecio(de.cuenta.propietario, forma, { precio: '8', vigenteDesde: '2026-03-06' })).estado).toBe(
      201,
    );
    expect(await atencion.novedadesDelDia(pendiente.diaId)).toEqual([]);

    const haciaAtras = await ponerPrecio(de.cuenta.propietario, forma, { precio: '7', vigenteDesde: '2026-03-05' });

    expect(haciaAtras.estado, JSON.stringify(haciaAtras.cuerpo)).toBe(201);
    expect(codigos(haciaAtras.cuerpo)).toContain('pendientes_completados');
    expect(await atencion.novedadesDelDia(pendiente.diaId)).toMatchObject([{ precio: '7.0000' }]);
    expect(await atencion.novedadesDelDia(pagado.diaId)).toMatchObject([{ precio: '8.0000' }]);
  }, 60_000);
});

describe('lo que se cuenta sin ver', () => {
  it('la función de pendientes solo cuenta los de la empresa de la sesión', async () => {
    const forma = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'fardo' });
    const persona = de.gente[11]!;
    await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-04',
        personas: [dias.presente(persona)],
        tarjetas: [dias.tarjeta(forma, [persona])],
      }),
    );
    const contar = async (empresaId: string) => {
      const [sesion] = await comoPropietario<{ cuenta_id: string }>(
        'select cuenta_id from core.empresas where id = $1',
        [empresaId],
      );
      const [fila] = await comoAplicacion<{ n: number }>(
        { cuentaId: sesion!.cuenta_id, empresaId },
        { sql: `select planilla.renglones_sin_precio($1, '2026-03-02') as n`, parametros: [forma] },
      );
      return fila!.n;
    };
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'Cuenta ajena',
      usuario: 'propietariocuentaajena',
      modulos: ['terceros', 'planilla'],
    });

    expect(await contar(de.cuenta.empresaId)).toBe(1);
    expect(await contar(ajena.empresaId)).toBe(0);
  }, 60_000);
});
