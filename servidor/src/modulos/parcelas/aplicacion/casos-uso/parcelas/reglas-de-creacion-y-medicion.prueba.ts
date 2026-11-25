import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { LocalidadInactiva, MedicionConFechaFutura, ParcelaInvalida } from '../../../dominio/errores-de-parcela.js';
import {
  AvisosDeParcelaEnMemoria,
  ConfiguracionDeParcelasFija,
  LigasEnMemoria,
  MedicionesEnMemoria,
  ParcelasEnMemoria,
} from '../../../pruebas/dobles-de-parcelas.js';
import { usosYEventosEnMemoria } from '../../../pruebas/dobles-de-usos.js';
import type { SolicitudDeMedicion } from '../../dto/medicion.dto.js';
import type { SolicitudDeParcela } from '../../dto/parcela.dto.js';
import { AnularMedicion } from '../mediciones/anular-medicion.js';
import { RegistrarMedicion } from '../mediciones/registrar-medicion.js';
import { CrearParcela } from './crear-parcela.js';

const operador = operadorDePrueba();
const localidadId = randomUUID();

const medicion = (cambios: Partial<SolicitudDeMedicion> = {}): SolicitudDeMedicion => ({
  vigenteDesde: '2026-01-01',
  fuente: 'escritura',
  cantidadOriginal: '2',
  unidadOriginal: 'manzana',
  varasPorLadoDeCuerda: null,
  cantidadUtil: null,
  documento: null,
  ...cambios,
});

const solicitud = (cambios: Partial<SolicitudDeParcela> = {}): SolicitudDeParcela => ({
  localidadId,
  parcelaMadreId: null,
  tipoId: randomUUID(),
  codigo: 'P1',
  nombre: 'Potrero 1',
  formaDeTenencia: 'propia',
  latitud: null,
  longitud: null,
  colindanciaNorte: null,
  colindanciaSur: null,
  colindanciaOriente: null,
  colindanciaPoniente: null,
  observaciones: null,
  inmuebles: [],
  medicion: null,
  ...cambios,
});

function armar() {
  const parcelas = new ParcelasEnMemoria();
  const mediciones = new MedicionesEnMemoria();
  const avisos = new AvisosDeParcelaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: parcelas,
    consultas: parcelas,
    ligas: new LigasEnMemoria(),
    mediciones,
    consultasDeMediciones: mediciones,
    ...usosYEventosEnMemoria(),
    configuracion: new ConfiguracionDeParcelasFija(2),
    avisos,
    reloj: new RelojFijo('2026-11-23'),
    auditoria: new AuditoriaEnMemoria(),
  };
  return {
    parcelas,
    mediciones,
    avisos,
    crear: new CrearParcela(dependencias),
    registrarMedicion: new RegistrarMedicion(dependencias),
    anularMedicion: new AnularMedicion(dependencias),
  };
}

describe('reglas al crear parcelas', () => {
  it('no crea parcelas en una localidad inactiva', async () => {
    const { parcelas, crear } = armar();
    parcelas.localidadesInactivas.add(localidadId);

    await expect(crear.ejecutar(operador, solicitud())).rejects.toThrow(LocalidadInactiva);
    expect(parcelas.registros.size).toBe(0);
  });

  it('no deja repetir un inmueble en la misma parcela', async () => {
    const { crear } = armar();
    const inmuebleId = randomUUID();
    const ligas = [
      { inmuebleId, superficieM2: null },
      { inmuebleId, superficieM2: null },
    ];

    await expect(crear.ejecutar(operador, solicitud({ inmuebles: ligas }))).rejects.toThrow(ParcelaInvalida);
  });
});

describe('fecha de las mediciones', () => {
  it('una medición con fecha futura se rechaza, al crear y al registrar; la de hoy se acepta', async () => {
    const { crear, registrarMedicion } = armar();
    const futura = medicion({ vigenteDesde: '2026-11-24' });
    const parcela = await crear.ejecutar(operador, solicitud());

    await expect(registrarMedicion.ejecutar(operador, { parcelaId: parcela.id, solicitud: futura })).rejects.toThrow(
      MedicionConFechaFutura,
    );
    await expect(crear.ejecutar(operador, solicitud({ codigo: 'P2', medicion: futura }))).rejects.toThrow(
      MedicionConFechaFutura,
    );
    const ficha = await registrarMedicion.ejecutar(operador, {
      parcelaId: parcela.id,
      solicitud: medicion({ vigenteDesde: '2026-11-23' }),
    });
    expect(ficha.mediciones).toHaveLength(1);
  });
});

describe('aviso de la superficie útil', () => {
  it('pregunta a los módulos de rubro solo cuando la útil baja', async () => {
    const { crear, registrarMedicion, avisos } = armar();
    const parcela = await crear.ejecutar(operador, solicitud({ medicion: medicion({ cantidadOriginal: '4' }) }));
    expect(avisos.recibidos).toEqual([]);

    await registrarMedicion.ejecutar(operador, {
      parcelaId: parcela.id,
      solicitud: medicion({ vigenteDesde: '2026-06-01', cantidadOriginal: '5' }),
    });
    expect(avisos.recibidos).toEqual([]);

    await registrarMedicion.ejecutar(operador, {
      parcelaId: parcela.id,
      solicitud: medicion({ vigenteDesde: '2026-07-01', cantidadOriginal: '3' }),
    });
    expect(avisos.recibidos).toEqual(['superficie:20962.12:2026-07-01']);
  });

  it('un módulo de rubro puede rechazar la baja y la medición no se guarda', async () => {
    const { crear, registrarMedicion, avisos } = armar();
    const parcela = await crear.ejecutar(operador, solicitud({ medicion: medicion({ cantidadOriginal: '4' }) }));
    avisos.rechazarCon = new ParcelaInvalida('Hay un ciclo sembrado.');

    const baja = registrarMedicion.ejecutar(operador, {
      parcelaId: parcela.id,
      solicitud: medicion({ vigenteDesde: '2026-07-01', cantidadOriginal: '3' }),
    });

    await expect(baja).rejects.toThrow('Hay un ciclo sembrado.');
  });

  it('anular la medición más reciente, si deja una útil menor, también pregunta', async () => {
    const { crear, registrarMedicion, anularMedicion, avisos } = armar();
    const parcela = await crear.ejecutar(operador, solicitud({ medicion: medicion({ cantidadOriginal: '2' }) }));
    const grande = await registrarMedicion.ejecutar(operador, {
      parcelaId: parcela.id,
      solicitud: medicion({ vigenteDesde: '2026-06-01', cantidadOriginal: '5' }),
    });

    await anularMedicion.ejecutar(operador, {
      medicionId: grande.mediciones.find((m) => m.vigenteDesde === '2026-06-01')!.id,
      solicitud: { motivo: 'Error' },
    });

    expect(avisos.recibidos).toEqual(['superficie:13974.74:2026-06-01']);
  });

  it('anular lee la medición con la fila bloqueada, para no pisar un plano recién subido', async () => {
    const { crear, mediciones, registrarMedicion, anularMedicion } = armar();
    const parcela = await crear.ejecutar(operador, solicitud({ medicion: medicion({ cantidadOriginal: '2' }) }));
    const otra = await registrarMedicion.ejecutar(operador, {
      parcelaId: parcela.id,
      solicitud: medicion({ vigenteDesde: '2026-06-01', cantidadOriginal: '5' }),
    });
    const medicionId = otra.mediciones.find((m) => m.vigenteDesde === '2026-06-01')!.id;

    await anularMedicion.ejecutar(operador, { medicionId, solicitud: { motivo: 'Error' } });

    expect(mediciones.bloqueadas).toEqual([medicionId]);
  });
});
