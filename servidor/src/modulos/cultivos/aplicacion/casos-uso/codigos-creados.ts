/** Los códigos que cada importación ha creado: solo a esos se les suman parcelas; los que ya existían se rechazan. */
export class CodigosCreados {
  private readonly porImportacion = new WeakMap<object, Set<string>>();

  agregar(operador: object, codigo: string): void {
    const codigos = this.porImportacion.get(operador) ?? new Set<string>();
    this.porImportacion.set(operador, codigos.add(codigo));
  }

  contiene(operador: object, codigo: string): boolean {
    return this.porImportacion.get(operador)?.has(codigo) ?? false;
  }
}
