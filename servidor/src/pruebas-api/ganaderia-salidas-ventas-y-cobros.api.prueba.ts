import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  autorizarVenta,
  prepararVentas,
  VENTAS as VENTAS_DE_CARTERA,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const VENTAS = '/api/ganaderia/ventas';
const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let finca: string;
let contador = 0;

const nuevoAnimal = async (): Promise<string> => {
  const creado = await e.cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `VC${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const ventaDeGanado = async (): Promise<string> => {
  const hecha = await e.cuenta.propietario.post(VENTAS, {
    fecha: '2026-03-01',
    animalIds: [await nuevoAnimal()],
    cliente: 'Coyote Pérez',
  });
  expect(hecha.estado).toBe(201);
  return hecha.cuerpo.venta.id as string;
};

const ventaDeControl = async () => {
  const respuesta = await e.vendedor.post(VENTAS_DE_CARTERA, ventaDe(e));
  expect(respuesta.estado).toBe(201);
  return respuesta.cuerpo as { id: string; numero: number; fecha: string };
};

const anularControl = async (ventaId: string) => {
  const autorizacionId = await autorizarVenta(e, {
    accion: 'anular_venta',
    referencia: ventaId,
    montoEnCentavos: 5000,
  });
  return e.vendedor.post(`${VENTAS_DE_CARTERA}/${ventaId}/anular`, { motivo: 'Error de registro', autorizacionId });
};

const auditadas = (accion: string, registroId: string) =>
  comoPropietario(
    `select 1 from core.auditoria where recurso = 'ganaderia.ventas' and accion = $1 and registro_id = $2`,
    [accion, registroId],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia', 'cuentas-por-cobrar'];
  e = await prepararVentas(entorno, 'GanVentasCobros', modulos);
  finca = await crearLocalidadDePrueba(e.cuenta.propietario, 'VC-1');
});

describe('venta de ganado ligada a una venta de Ventas y cobros', () => {
  it('se liga por número y fecha, se desliga con rastro y el mismo documento no sirve a dos ventas', async () => {
    const [ganado, otra] = [await ventaDeGanado(), await ventaDeGanado()];
    const control = await ventaDeControl();
    const liga = { modulo: 'cuentas-por-cobrar', referencia: String(control.numero), fecha: control.fecha };

    const ligada = await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, liga);
    const repetida = await e.cuenta.propietario.post(`${VENTAS}/${otra}/documento`, liga);
    const desligada = await e.cuenta.propietario.delete(`${VENTAS}/${ganado}/documento`);

    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(200);
    expect(ligada.cuerpo).toMatchObject({ documentoDeVentaId: control.id, sinDocumento: false });
    expect(repetida.cuerpo.error.codigo).toBe('documento_de_venta_ya_ligado');
    expect(desligada.estado).toBe(200);
    expect(desligada.cuerpo.documentoDeVentaId).toBeNull();
    expect(await auditadas('quitar', ganado)).toHaveLength(1);
  });

  it('si Ventas y cobros anula su venta, la venta de ganado queda con «documento anulado»', async () => {
    const ganado = await ventaDeGanado();
    const control = await ventaDeControl();
    await e.cuenta.propietario.post(`${VENTAS}/${ganado}/documento`, {
      modulo: 'cuentas-por-cobrar',
      referencia: String(control.numero),
      fecha: control.fecha,
    });

    const anulada = await anularControl(control.id);
    const ficha = await e.cuenta.propietario.get(`${VENTAS}/${ganado}`);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(ficha.cuerpo).toMatchObject({ estado: 'vigente', documentoAnulado: true });
  });
});
