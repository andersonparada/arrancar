import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CargaInicialDeFilaDeCiclo, CicloDto } from '../../dto/ciclo.dto.js';
import type { RegistrarSiembra } from '../ciclos/registrar-siembra.js';
import { CargarFilaDeCiclo } from './cargar-fila-de-ciclo.js';
import type { CargarSaldoInicialDelCiclo } from './cargar-saldo-inicial-del-ciclo.js';

const operador = {} as Operador;
const carga: CargaInicialDeFilaDeCiclo = {
  fechaDeSiembra: null,
  fechaDeCorte: '2026-12-15',
  rubroDelSaldoId: 'r',
  costoAcumulado: '10.00',
};

const conAvisos = {
  ejecutar: async () => ({
    avisos: [
      { codigo: 'compras_anteriores_en_bolsa_comun', mensaje: 'bolsa' },
      { codigo: 'corte_distinto_del_dia_anterior', mensaje: 'corte' },
      { codigo: 'cosechas_sin_costo', mensaje: 'no sale' },
    ],
  }),
} as unknown as CargarSaldoInicialDelCiclo;

const fila = (saldoInicialEn: string | null) =>
  new CargarFilaDeCiclo({} as RegistrarSiembra, conAvisos).ejecutar(operador, {
    ciclo: { id: 'c', saldoInicialEn, fechaDeSiembra: null } as CicloDto,
    carga,
  });

describe('CargarFilaDeCiclo', () => {
  it('avisa del corte y de la bolsa común en su columna, en la primera fila con costo del ciclo', async () => {
    await expect(fila(null)).resolves.toMatchObject({
      avisos: [
        { campo: 'costoAcumulado', mensaje: 'bolsa' },
        { campo: 'fechaDeCorte', mensaje: 'corte' },
      ],
    });
  });

  it('las filas siguientes del mismo ciclo no repiten los avisos', async () => {
    await expect(fila('2026-12-15')).resolves.toMatchObject({ avisos: [] });
  });
});
