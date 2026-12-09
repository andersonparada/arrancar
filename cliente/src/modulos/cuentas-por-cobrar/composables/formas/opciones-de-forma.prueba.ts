import { describe, expect, it } from 'vitest';
import type { Usuario } from '@/modulos/core/servicios/usuarios.api';
import { itemsDeCajas, itemsDeUsuarios } from './opciones-de-forma';

const usuario = (id: string, nombres: string, activo: boolean): Usuario =>
  ({
    id,
    usuario: nombres.toLowerCase(),
    nombres,
    apellidos: 'Pérez',
    activo,
    empresas: [{ empresaId: 'e1' }],
  }) as unknown as Usuario;

describe('opciones de una forma de venta', () => {
  it('las cajas salen por nombre y una inactiva solo si ya estaba elegida', () => {
    const cajas = [
      { id: '1', nombre: 'Terraza' },
      { id: '2', nombre: 'Barra' },
      { id: '3', nombre: 'Vieja', activa: false },
    ];
    expect(itemsDeCajas(cajas, []).map((c) => c.texto)).toEqual(['Barra', 'Terraza']);
    expect(itemsDeCajas(cajas, ['3']).map((c) => c.texto)).toEqual(['Barra', 'Terraza', 'Vieja']);
  });

  it('los usuarios son los de la empresa activa, por nombre, sin los inactivos salvo los ya elegidos', () => {
    const usuarios = [
      usuario('1', 'Zoila', true),
      usuario('2', 'Ana', true),
      usuario('3', 'Beto', false),
      { ...usuario('4', 'Carlos', true), empresas: [{ empresaId: 'otra' }] } as unknown as Usuario,
    ];
    expect(itemsDeUsuarios(usuarios, 'e1', []).map((u) => u.id)).toEqual(['2', '1']);
    expect(itemsDeUsuarios(usuarios, 'e1', ['3']).map((u) => u.id)).toEqual(['2', '3', '1']);
  });
});
