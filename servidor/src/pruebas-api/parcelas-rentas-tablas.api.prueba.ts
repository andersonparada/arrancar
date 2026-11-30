import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CONTRATOS as RUTA,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
  cuerpoDeContrato,
} from './soporte/escenario-de-contratos.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let contratoId: string;
let numero = 0;

/** Inserta con el dueño de la base (sin pasar por el dominio) para que solo respondan las restricciones de la tabla. */
async function insertar(cambios: Record<string, unknown>): Promise<void> {
  numero += 1;
  const columnas = {
    contrato_id: contratoId,
    empresa_id: cuenta.empresaId,
    numero,
    vencimiento: '2090-01-05',
    periodo_desde: '2090-01-01',
    periodo_hasta: '2090-01-31',
    forma_de_renta: 'dinero',
    monto: '100',
    ...cambios,
  };
  const nombres = Object.keys(columnas);
  await comoPropietario(
    `insert into parcelas.cuotas_de_renta (${nombres.join(', ')}) values (${nombres.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(columnas),
  );
}

const MARCA = { estado: 'documentada', marcada_en: '2090-01-06T10:00:00Z', marcada_por: crypto.randomUUID() };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Tablas de cuotas',
    usuario: 'propietariotablascuotas',
    modulos: ['terceros', 'parcelas'],
  });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'RT-1');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  const parcelaId = await crearParcelaDePrueba(cuenta.propietario, { localidadId, tipoId }, 'RT-P1');
  const contraparteId = await crearTerceroDePrueba(cuenta.propietario, 'Tercero de las cuotas');
  const creado = await cuenta.propietario.post(
    RUTA,
    cuerpoDeContrato(
      { localidadId, contraparteId, parcelaIds: [parcelaId] },
      {
        clase: 'comodato',
        formaDeRenta: null,
        periodicidad: null,
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        diaDeVencimiento: null,
      },
    ),
  );
  contratoId = creado.cuerpo.id;
  numero = 100;
});

describe('restricciones de parcelas.cuotas_de_renta', () => {
  it('el número es único por contrato y positivo', async () => {
    await insertar({ numero: 1 });

    await expect(insertar({ numero: 1 })).rejects.toThrow('cuotas_de_renta_numero_unico');
    await expect(insertar({ numero: 0 })).rejects.toThrow('cuotas_de_renta_numero_positivo');
  });

  it('el período va en orden y la cuota lleva monto o cantidad, no los dos', async () => {
    await expect(insertar({ periodo_hasta: '2089-12-31' })).rejects.toThrow('cuotas_de_renta_periodo_ordenado');
    await expect(insertar({ monto: '0' })).rejects.toThrow('cuotas_de_renta_monto_valido');
    await expect(insertar({ monto: null, cantidad: '-1' })).rejects.toThrow('cuotas_de_renta_cantidad_valida');
    await expect(insertar({ cantidad: '5' })).rejects.toThrow('cuotas_de_renta_una_sola_medida');
    await insertar({ monto: null, cantidad: null });
  });

  it('el estado es de la lista y la marca se escribe completa', async () => {
    await expect(insertar({ estado: 'pagada' })).rejects.toThrow('cuotas_de_renta_estado_valido');
    await expect(insertar({ estado: 'documentada' })).rejects.toThrow('cuotas_de_renta_marca_completa');
    await expect(insertar({ marcada_en: MARCA.marcada_en })).rejects.toThrow('cuotas_de_renta_marca_completa');
    await insertar(MARCA);
  });

  it('la referencia solo va documentada y el motivo solo omitida', async () => {
    await expect(insertar({ referencia: 'F-1' })).rejects.toThrow('cuotas_de_renta_referencia_documentada');
    await expect(insertar({ ...MARCA, referencia: ' F-1' })).rejects.toThrow('cuotas_de_renta_referencia_valida');
    await expect(insertar({ motivo_de_omision: 'Condonada' })).rejects.toThrow('cuotas_de_renta_motivo_de_omision');
    await expect(insertar({ ...MARCA, estado: 'omitida' })).rejects.toThrow('cuotas_de_renta_motivo_de_omision');
    await insertar({ ...MARCA, estado: 'omitida', motivo_de_omision: 'Condonada' });
  });

  it('el contrato debe ser de la misma empresa', async () => {
    await expect(insertar({ contrato_id: crypto.randomUUID() })).rejects.toThrow('cuotas_de_renta_contrato_fk');
  });
});
