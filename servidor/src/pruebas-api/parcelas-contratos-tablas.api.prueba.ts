import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearParcelaDePrueba, crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let otraLocalidadId: string;
let parcelaId: string;
let contraparteId: string;
let contador = 0;

/** Inserta con el dueño de la base (sin pasar por el dominio) para que solo respondan las restricciones de la tabla. */
async function insertar(cambios: Record<string, unknown>): Promise<string> {
  contador += 1;
  const columnas = {
    empresa_id: cuenta.empresaId,
    numero: contador + 5000,
    localidad_id: localidadId,
    clase: 'arrendamiento',
    lado: 'recibido',
    contraparte_id: contraparteId,
    contraparte: 'Arrendador',
    fecha_de_inicio: '2026-01-01',
    forma_de_renta: 'dinero',
    periodicidad: 'mensual',
    monto_por_periodo: '100',
    moneda: 'GTQ',
    monto_incluye_iva: false,
    ...cambios,
  };
  const nombres = Object.keys(columnas);
  const filas = await comoPropietario<{ id: string }>(
    `insert into parcelas.contratos (${nombres.join(', ')}) values (${nombres.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(columnas),
  );
  return filas[0]!.id;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Tablas de contratos',
    usuario: 'propietariotablascontratos',
    modulos: ['terceros', 'parcelas'],
  });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'CTT-1');
  otraLocalidadId = await crearLocalidadDePrueba(cuenta.propietario, 'CTT-2');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  parcelaId = await crearParcelaDePrueba(cuenta.propietario, { localidadId, tipoId }, 'CTT-P1');
  contraparteId = await crearTerceroDePrueba(cuenta.propietario, 'Tercero de las tablas');
});

describe('restricciones de parcelas.contratos', () => {
  it('la renta se escribe completa según su forma', async () => {
    await expect(insertar({ monto_por_periodo: null })).rejects.toThrow('contratos_renta_en_dinero_completa');
    await expect(insertar({ monto_por_periodo: '0' })).rejects.toThrow('contratos_renta_en_dinero_completa');
    await expect(insertar({ moneda: null })).rejects.toThrow('contratos_renta_en_dinero_completa');
    await expect(
      insertar({ forma_de_renta: null, periodicidad: null, moneda: null, monto_incluye_iva: null }),
    ).rejects.toThrow('contratos_renta_en_dinero_completa');
    await expect(insertar({ periodicidad: null })).rejects.toThrow('contratos_periodicidad_con_renta');
  });

  it('en especie lleva producto, y el porcentaje no pasa de 100', async () => {
    const especie = {
      forma_de_renta: 'especie_porcentaje',
      periodicidad: 'por_cosecha',
      monto_por_periodo: null,
      moneda: null,
      monto_incluye_iva: null,
      porcentaje_de_cosecha: '50',
    };

    await expect(insertar(especie)).rejects.toThrow('contratos_producto_de_la_especie');
    await expect(insertar({ ...especie, producto: 'maíz', porcentaje_de_cosecha: '101' })).rejects.toThrow(
      'contratos_renta_en_porcentaje_completa',
    );
    await insertar({ ...especie, producto: 'maíz' });
  });

  it('el comodato no lleva renta y las listas y fechas se cuidan', async () => {
    await expect(insertar({ clase: 'comodato' })).rejects.toThrow('contratos_comodato_sin_renta');
    await expect(insertar({ clase: 'prestamo' })).rejects.toThrow('contratos_clase_valida');
    await expect(insertar({ fecha_de_fin: '2026-01-01' })).rejects.toThrow('contratos_fechas_ordenadas');
    await expect(insertar({ inscrito: true })).rejects.toThrow('contratos_inscripcion_completa');
    await expect(insertar({ estado: 'terminado' })).rejects.toThrow('contratos_terminacion_completa');
    await expect(insertar({ estado: 'anulado' })).rejects.toThrow('contratos_anulacion_completa');
  });

  it('el número es único por empresa y año', async () => {
    await insertar({ numero: 9001 });

    await expect(insertar({ numero: 9001 })).rejects.toThrow('contratos_numero_unico');
  });

  it('la contraparte debe ser un tercero que exista y la localidad, de la empresa', async () => {
    await expect(insertar({ contraparte_id: crypto.randomUUID() })).rejects.toThrow(
      'contratos_contraparte_id_terceros_id_fk',
    );
    await expect(insertar({ localidad_id: crypto.randomUUID() })).rejects.toThrow('contratos_localidad_fk');
  });
});

describe('restricciones de parcelas.parcelas_de_contratos', () => {
  const ligar = (contratoId: string, parcela: string, localidad: string) =>
    comoPropietario(
      'insert into parcelas.parcelas_de_contratos (contrato_id, parcela_id, empresa_id, localidad_id) values ($1, $2, $3, $4)',
      [contratoId, parcela, cuenta.empresaId, localidad],
    );

  it('la parcela es de la localidad del contrato, por llave', async () => {
    const contratoId = await insertar({});
    const enOtraLocalidad = await insertar({ localidad_id: otraLocalidadId });

    await ligar(contratoId, parcelaId, localidadId);
    await expect(ligar(enOtraLocalidad, parcelaId, otraLocalidadId)).rejects.toThrow(
      'parcelas_de_contratos_parcela_fk',
    );
    await expect(ligar(await insertar({}), parcelaId, otraLocalidadId)).rejects.toThrow(
      'parcelas_de_contratos_contrato_fk',
    );
  });

  it('una parcela no repite en el mismo contrato y los m² son mayores que cero', async () => {
    const contratoId = await insertar({});
    await ligar(contratoId, parcelaId, localidadId);

    await expect(ligar(contratoId, parcelaId, localidadId)).rejects.toThrow('parcelas_de_contratos_pk');
    await expect(
      comoPropietario('update parcelas.parcelas_de_contratos set superficie_m2 = 0 where contrato_id = $1', [
        contratoId,
      ]),
    ).rejects.toThrow('parcelas_de_contratos_superficie_valida');
  });

  it('al borrar el contrato se van sus parcelas; la parcela con contrato no se borra', async () => {
    const contratoId = await insertar({});
    await ligar(contratoId, parcelaId, localidadId);

    await expect(comoPropietario('delete from parcelas.parcelas where id = $1', [parcelaId])).rejects.toThrow(
      'parcelas_de_contratos_parcela_fk',
    );
    await comoPropietario('delete from parcelas.contratos where id = $1', [contratoId]);
    const filas = await comoPropietario('select 1 from parcelas.parcelas_de_contratos where contrato_id = $1', [
      contratoId,
    ]);
    expect(filas).toHaveLength(0);
  });
});
