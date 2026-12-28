import { describe, expect, it } from 'vitest';
import { avisoDeFueraDeBodega } from './aviso-de-fuera-de-bodega';

const sesion = (modulos: string[]) => ({
  moduloActivo: (clave: string) => modulos.includes(clave),
  config: <T>() => true as T,
});
const bien = [{ tipo: 'bien_sin_existencia' }];

describe('el aviso de lo que no pasa por bodega', () => {
  it('habla del hato solo a quien lo lleva', () => {
    expect(avisoDeFueraDeBodega(bien, sesion(['inventarios']))).not.toContain('hato');
    expect(avisoDeFueraDeBodega(bien, sesion(['inventarios', 'ganaderia']))).toContain('hato');
  });

  it('no sale sin Inventarios ni con otras líneas', () => {
    expect(avisoDeFueraDeBodega(bien, sesion([]))).toBeNull();
    expect(avisoDeFueraDeBodega([{ tipo: 'articulo' }], sesion(['inventarios']))).toBeNull();
  });
});
