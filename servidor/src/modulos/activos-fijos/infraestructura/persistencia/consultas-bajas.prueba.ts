/** Prueba de integración contra PostgreSQL: el acta de un componente lista los bienes del acto entero. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { prepararEscenarioEnBd, type EscenarioEnBd } from '../../pruebas/escenario-en-bd.js';
import { activos } from './activos.tablas.js';
import { bajas } from './bajas.tablas.js';
import { ConsultasBajasDrizzle } from './consultas-bajas.drizzle.js';

let escenario: EscenarioEnBd;
const contexto = () => escenario.en(escenario.empresaA1);

async function crearActivo(codigo: string, activoPadreId: string | null = null): Promise<string> {
  const [fila] = await enTransaccionSegura(contexto(), (tx) =>
    tx
      .insert(activos)
      .values({
        empresaId: escenario.empresaA1,
        claseId: escenario.claseA1,
        codigo,
        descripcion: `Bien ${codigo}`,
        tipoDeRegistro: 'activo',
        origen: 'compra',
        estado: 'en_construccion',
        fechaDeAdquisicion: '2026-01-01',
        activoPadreId,
      })
      .returning(),
  );
  return fila!.id;
}

const bajaDe = (activoId: string) =>
  ({
    empresaId: escenario.empresaA1,
    activoId,
    numero: 7,
    anioDeNumero: 2026,
    fecha: '2026-11-10',
    causa: 'robo',
    descripcion: 'Robo en la bodega',
    autorizadaPor: 'Gerencia',
    costo: '1000.00',
    depreciacionAcumuladaContable: '100.00',
    valorEnLibros: '900.00',
    costoFiscal: '1000.00',
    baseFiscal: '1000.00',
    depreciacionAcumuladaFiscal: '100.00',
    valorFiscalPorDepreciar: '900.00',
  }) satisfies typeof bajas.$inferInsert;

beforeAll(async () => {
  escenario = await prepararEscenarioEnBd('consultasbajasaf');
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('ConsultasBajasDrizzle: bienes del acto', () => {
  it('la baja de un componente lista el principal y los demás bienes del acto; la del principal, sus componentes', async () => {
    const principal = await crearActivo('AF-0001');
    const taladro = await crearActivo('AF-0002', principal);
    const sierra = await crearActivo('AF-0003', principal);
    const [bajaPrincipal, bajaTaladro] = await enTransaccionSegura(contexto(), (tx) =>
      tx
        .insert(bajas)
        .values([bajaDe(principal), bajaDe(taladro), bajaDe(sierra)])
        .returning(),
    );
    const consultas = new ConsultasBajasDrizzle();
    const leer = (id: string) => enTransaccionSegura(contexto(), () => consultas.obtener(id));

    const delTaladro = await leer(bajaTaladro!.id);
    const delPrincipal = await leer(bajaPrincipal!.id);

    expect(delTaladro.activo.codigo).toBe('AF-0002');
    expect(delTaladro.componentes.map((c) => c.codigo)).toEqual(['AF-0001', 'AF-0003']);
    expect(delPrincipal.componentes.map((c) => c.codigo)).toEqual(['AF-0002', 'AF-0003']);
  });
});
