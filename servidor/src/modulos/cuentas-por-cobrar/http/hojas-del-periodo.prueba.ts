import { describe, expect, it } from 'vitest';
import type { CastigosDto } from '../aplicacion/dto/reportes-de-cartera-del-periodo.dto.js';
import { avisoDeCobradoDeMas } from './columnas-de-cartera.js';
import { hojaDeCastigos } from './hojas-del-periodo.js';

describe('Excel de castigos y recuperaciones', () => {
  it('muestra el régimen de ISR con su nombre', () => {
    const claves = ['utilidades', 'opcional_simplificado', 'exento', 'no_aplica', 'sin_datos'];
    const reporte = {
      ...{ desde: '2026-01-01', hasta: '2026-01-31', filtros: 'Clase: todas', notas: [], excluido: null },
      totales: { castigado: '0.00', recuperado: '0.00' },
      filas: claves.map((regimenIsr) => ({ regimenIsr, clase: 'formal', tipo: 'castigo', causa: 'otra' })),
    } as unknown as CastigosDto;

    const nombres = hojaDeCastigos(reporte).filas.map((fila) => (fila as { regimenIsr: string }).regimenIsr);

    expect(nombres).toEqual(['Sobre las utilidades', 'Opcional simplificado', 'Exento', 'No aplica', 'Sin registrar']);
  });

  it('el aviso de «cobrados de más» no culpa solo a los cobros', () => {
    expect(avisoDeCobradoDeMas({ documentos: 1, monto: '300.00' })[0]).toMatch(
      /anterior al día en que se reabrió el saldo: al anular un cobro o un castigo, o por una recuperación/,
    );
  });
});
