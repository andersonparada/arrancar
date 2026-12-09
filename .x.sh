rm -f "$0"
cd ~/proyectos/arrancar/.claude/worktrees/wf_22db1344-fca-30
BD_PRUEBAS=c_gan_6_2 VITEST_MAX_WORKERS=3 npx vitest run --root servidor armar-pendientes 2>&1 | tail -30
