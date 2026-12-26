-- Visitante sem login recebia erro ao ler settings: a política chamava has_role, que anon não pode executar,
-- assim que passou a existir configuração não pública. Separa a regra do visitante da regra do admin.
drop policy "le config publica" on public.settings;
create policy "visitante le config publica" on public.settings for select to anon using (public);
create policy "logado le config publica, admin le todas" on public.settings for select to authenticated
  using (public or (select public.has_role((select auth.uid()), 'admin')));
