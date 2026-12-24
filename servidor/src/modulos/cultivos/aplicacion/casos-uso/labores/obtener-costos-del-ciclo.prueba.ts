import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CostosDelCicloDto } from '../../dto/labor.dto.js';
import type { AvisoDeRentaEnEspecie } from '../../../dominio/aviso-de-renta-en-especie.js';
import { ObtenerCostosDelCiclo } from './obtener-costos-del-ciclo.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';

const operador = operadorDePrueba();
const CICLO = '00000000-0000-4000-8000-0000000000c1';
const AVISO: AvisoDeRentaEnEspecie = { codigo: 'renta_en_especie_sin_devengar', mensaje: 'Contrato 3 (maíz)' };
const COSTOS = { costoReal: '0.00', filas: [] } as unknown as CostosDelCicloDto;

function casoDeUso(): ObtenerCostosDelCiclo {
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auxiliar: { deCiclo: async () => COSTOS },
  } as unknown as DependenciasDeLabores;
  return new ObtenerCostosDelCiclo(dependencias, { deCiclo: async () => [AVISO] }, { obtener: async () => null });
}

describe('ObtenerCostosDelCiclo y los avisos de renta en especie', () => {
  const pedido = { cicloId: CICLO, vista: { verCostos: true } };

  it('los avisos nombran el contrato y su producto: salen a quien puede ver contratos', async () => {
    const costos = await casoDeUso().ejecutar(operador, { ...pedido, verContratos: true });

    expect(costos.avisos).toEqual([AVISO]);
  });

  it('quien no ve contratos recibe el costo sin los avisos', async () => {
    const costos = await casoDeUso().ejecutar(operador, { ...pedido, verContratos: false });

    expect(costos.avisos).toEqual([]);
    expect(costos.costoReal).toBe('0.00');
  });
});
