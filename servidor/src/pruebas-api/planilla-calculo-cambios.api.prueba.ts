import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * Lo que pasa con los cambios después de calcular: quien cambia la cuenta de pago de una persona no aprueba la planilla (S1),
 * la ficha de cambios no entrega quién tocó salario o cuenta a quien no ve montos (S15) y un ajuste deja el costo del recibo
 * cuadrando con sus totales.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let editor: ClienteApi;
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cambios del cálculo',
    usuario: 'propietariocambioscalculo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  editor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Editor',
    apellidos: 'De cuentas',
    permisos: [
      ...BASE,
      'planilla.montos.ver',
      'planilla.planillas.aprobar',
      'planilla.trabajadores.ver',
      'planilla.trabajadores.editar',
      'planilla.trabajadores.cuenta-bancaria',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

/** Una planilla de la semana `n` calculada por el propietario, con cinco días del trabajador. */
async function calculada(n: number): Promise<string> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const lunes = Date.UTC(2026, 2, 2 + 7 * n);
  const novedades = [0, 1, 2, 3, 4].map((i) =>
    novedadDeDias(escenario, new Date(lunes + i * 86_400_000).toISOString().slice(0, 10)),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  return planilla.id;
}

/** Cambia la cuenta de pago de la persona, con la ficha que ya tenía. */
async function cambiarCuenta(cliente: ClienteApi, numeroDeCuenta: string) {
  const actual = (await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo;
  const { terceroId, codigo, sexo, fechaDeNacimiento, estadoCivil, hijos, formaDePago } = actual.trabajador;
  const respuesta = await cliente.put(`/api/planilla/trabajadores/${escenario.trabajadorId}`, {
    terceroId,
    codigo,
    sexo,
    fechaDeNacimiento,
    estadoCivil,
    hijos,
    vecindadDepartamentoCodigo: '01',
    vecindadMunicipioCodigo: '01',
    formaDePago: formaDePago === 'efectivo' ? 'transferencia' : formaDePago,
    cuenta: { banco: 'Banrural', tipoDeCuenta: 'monetaria', numeroDeCuenta },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

describe('quien cambia la cuenta de pago después de calcular no aprueba (S1)', () => {
  it('aprobar vuelve a revisar los cambios: el autor del cambio es interviniente, otra persona aprueba', async () => {
    const planillaId = await calculada(20);
    await cambiarCuenta(editor, '0011223344');
    const ajeno = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Ajeno',
      apellidos: 'Aprobador',
      permisos: [...BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
    });

    const delEditor = await editor.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);
    const delAjeno = await ajeno.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);

    expect(delEditor.estado).toBe(422);
    expect(delEditor.cuerpo.error.codigo).toBe('interviniente_no_puede_aprobar');
    expect(delAjeno.estado, JSON.stringify(delAjeno.cuerpo)).toBe(200);
  });
});

describe('la ficha de cambios y los recursos sensibles de la auditoría (S15)', () => {
  it('quien no ve montos no recibe quién cambió el salario ni la cuenta; quien los ve, sí', async () => {
    const planillaId = await calculada(21);
    await cambiarCuenta(editor, '0099887766');
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: BASE,
    });
    const papeles = async (cliente: ClienteApi) =>
      (await cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/cambios-desde-la-ultima`)).cuerpo.cambios.map(
        (c: { papel: string }) => c.papel,
      );

    expect(await papeles(editor)).toContain('cambio_de_cuenta');
    expect(await papeles(sinMontos)).not.toContain('cambio_de_cuenta');
    expect(await papeles(sinMontos)).not.toContain('cambio_de_salario');
  });
});

describe('la ficha dice qué motivos exige la política de la empresa', () => {
  it('con la exigencia apagada la ficha lo informa; al restablecerla, vuelve a exigirlos', async () => {
    const planillaId = await calculada(23);
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/cambios-desde-la-ultima`;
    const clave = '/api/configuracion/planilla.aprobacion.exigir_motivo_bajo_minimo';
    expect((await cuenta.propietario.get(ruta)).cuerpo).toMatchObject({
      exigeMotivoBajoMinimo: true,
      exigeMotivoSinDocumento: true,
    });

    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const fijada = await entorno.soporte.put(clave, { nivel: 'empresa', valor: false, motivo: 'Prueba' });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);
    const apagada = (await cuenta.propietario.get(ruta)).cuerpo;
    await entorno.soporte.delete(`${clave}?nivel=empresa&motivo=Prueba`);

    expect(apagada).toMatchObject({ exigeMotivoBajoMinimo: false, exigeMotivoSinDocumento: true });
  });
});

describe('ajustar una línea mantiene el costo del recibo', () => {
  it('salarial + cargas sigue siendo devengado + aportes + provisiones', async () => {
    const planillaId = await calculada(22);
    const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
    const linea = recibo.lineas.find((l: { codigo: string }) => l.codigo === 'JORNAL');

    const ajuste = await cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${planillaId}/recibos/${recibo.id}/lineas/${linea.id}`,
      {
        monto: '300.00',
        motivo: 'Corrección de la asistencia',
      },
    );

    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    const [costo] = await comoPropietario<{ suma: string; totales: string }>(
      `select (c.salarial + c.cargas)::text as suma, (r.devengado + r.aportes + r.provisiones)::text as totales
         from planilla.costos_de_recibo c join planilla.recibos r on r.id = c.recibo_id where r.id = $1`,
      [recibo.id],
    );
    expect(costo!.suma).toBe(costo!.totales);
    expect(ajuste.cuerpo.devengado).not.toBe(recibo.devengado);
  });
});
