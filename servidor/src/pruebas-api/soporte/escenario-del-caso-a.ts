import { expect } from 'vitest';
import { empresaConInicio } from './apertura-por-api.js';
import type { EntornoApi } from './entorno-api.js';
import { cerrarLosMeses, enlazar, registrarDatosFiscales } from './escenario-de-cierre-del-ejercicio.js';
import { consultar } from './escenario-de-documentos.js';
import { crearCuentas, type EscenarioDeEstados } from './escenario-de-estados-api.js';
import { crearCuentasDelPatrimonio, partidaDeLineas } from './escenario-despues-del-cierre.js';

interface Importe {
  monto: string;
  tipo?: string;
}

const CUENTAS_DEL_CASO_A = [
  {
    codigo: '2.3',
    nombre: 'Gastos acumulados por pagar',
    tipo: 'balance',
    naturaleza: 'acreedora',
    rubro: 'otras_cuentas_por_pagar',
    claseDeFlujo: 'operacion',
  },
  { codigo: '4.4', nombre: 'Costo de ventas', tipo: 'resultados', naturaleza: 'deudora', rubro: 'costo_de_ventas' },
  {
    codigo: '4.5',
    nombre: 'Impuesto sobre la renta',
    tipo: 'resultados',
    naturaleza: 'deudora',
    rubro: 'impuesto_sobre_la_renta',
  },
];

async function crearCuentasDelCasoA(escenario: EscenarioDeEstados): Promise<void> {
  const { propietario } = escenario.cuenta;
  await crearCuentasDelPatrimonio(escenario);
  for (const definicion of CUENTAS_DEL_CASO_A) {
    const creada = await propietario.post('/api/contabilidad/cuentas', { ...definicion, esDeDetalle: true });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    escenario.cuentas[definicion.codigo] = creada.cuerpo.id as string;
  }
}

/** Ventas 600,000; costo 330,000; gastos 120,000; impuesto 9,000 y retiros 80,000, sobre un capital de 500,000. */
async function registrarElAnio(escenario: EscenarioDeEstados): Promise<void> {
  const escribir = (fecha: string, [debe, haber]: [string, string], { monto, tipo = 'diario' }: Importe) =>
    partidaDeLineas(escenario, {
      tipo,
      fecha,
      glosa: `Partida del ${fecha}`,
      lineas: [
        [debe, monto, '0'],
        [haber, '0', monto],
      ],
    });
  await escribir('2027-01-01', ['1.1', '3.1'], { monto: '500000.00', tipo: 'apertura' });
  await escribir('2027-03-01', ['1.1', '4.1'], { monto: '600000.00' });
  await escribir('2027-04-01', ['4.4', '1.1'], { monto: '330000.00' });
  await escribir('2027-05-01', ['4.2', '1.1'], { monto: '120000.00' });
  await escribir('2027-06-01', ['4.5', '1.1'], { monto: '9000.00' });
  await escribir('2027-07-01', ['3.4', '1.1'], { monto: '80000.00' });
}

async function enlazarYArmar(escenario: EscenarioDeEstados): Promise<void> {
  const { propietario, empresaId } = escenario.cuenta;
  await registrarDatosFiscales(empresaId);
  await enlazar(escenario, 'resultado_del_ejercicio', '3.2');
  await enlazar(escenario, 'resultados_acumulados', '3.3');
  await enlazar(escenario, 'ajustes_de_ejercicios_anteriores', '3.3');
  await enlazar(escenario, 'retiros_del_propietario', '3.4');
  await enlazar(escenario, 'capital_del_propietario', '3.1');
  const carga = await propietario.post(`/api/empresas/${empresaId}/carga-inicial/cerrar`, { motivo: 'Lista' });
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
}

/** El caso A de §5.3 como individual con capital enlazado, desde enero de 2027, con los doce meses cerrados. */
export async function prepararElCasoA(entorno: EntornoApi, usuario: string): Promise<EscenarioDeEstados> {
  const cuenta = await empresaConInicio(entorno, {
    nombre: usuario,
    usuario,
    fechaDeInicio: '2027-01-01',
    modulos: ['terceros', 'contabilidad'],
  });
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2027-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    firmaRepresentante: 'Ana Pérez',
    firmaContador: 'Luis Gómez',
    registroDelContador: '1234',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const escenario = { cuenta, cuentas: await crearCuentas(cuenta) };
  await crearCuentasDelCasoA(escenario);
  await registrarElAnio(escenario);
  await enlazarYArmar(escenario);
  await cerrarLosMeses(cuenta.propietario, 2027);
  return escenario;
}

/** El dueño de la base hace fallar el último paso, cerrar el 13, solo en esta empresa. */
export async function conFalloAlCerrarEl13<T>(empresaId: string, accion: () => Promise<T>): Promise<T> {
  await consultar(
    `create or replace function public.prueba_fallo_del_cierre() returns trigger language plpgsql
       set search_path = pg_temp as $$ begin raise exception 'fallo provocado por la prueba'; end $$;
     create trigger prueba_fallo_del_cierre before update on contabilidad.periodos for each row
       when (new.mes = 13 and new.estado = 'cerrado' and new.empresa_id = '${empresaId}')
       execute function public.prueba_fallo_del_cierre()`,
  );
  try {
    return await accion();
  } finally {
    await consultar(
      `drop trigger prueba_fallo_del_cierre on contabilidad.periodos;
       drop function public.prueba_fallo_del_cierre()`,
    );
  }
}
