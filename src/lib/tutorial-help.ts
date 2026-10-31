export function fieldHelp(label: string) {
  const text = label.toLowerCase();
  if (/cpf|cnpj/.test(text))
    return "Informe o documento da pessoa ou empresa correspondente ao cadastro. Confira os caracteres e os dígitos antes de salvar.";
  if (/cep/.test(text))
    return "Informe os oito dígitos do CEP. Quando disponível, a consulta preenche o endereço; confira número e complemento.";
  if (/competência/.test(text))
    return "Selecione o mês de referência do cálculo. A competência pode ser diferente do mês de vencimento.";
  if (/percent|%|administração/.test(text))
    return "Informe o percentual entre 0 e 100 conforme a condição acordada no contrato. Confira a base de cálculo apresentada.";
  if (/valor|preço|aluguel|r\$/.test(text))
    return "Informe o valor em reais, com até duas casas decimais. Confira se o campo representa valor mensal, parcela ou pagamento realizado.";
  if (/data|vencimento|início|fim/.test(text))
    return "Selecione a data correspondente ao evento. Confira a vigência e as datas relacionadas antes de salvar.";
  if (/foto|arquivo|documento|anexo/.test(text))
    return "Selecione um arquivo permitido e confira os limites exibidos. Documentos privados devem ser enviados nas áreas de acesso restrito.";
  if (/proprietário|locador|locatário|fiador/.test(text))
    return "Selecione a pessoa cadastrada nesta imobiliária e confira se o papel corresponde ao vínculo desejado.";
  if (/email|e-mail/.test(text))
    return "Informe um endereço de e-mail válido da pessoa responsável. Confira a grafia antes de salvar.";
  if (/telefone|whatsapp/.test(text))
    return "Informe o telefone com DDD e, quando aplicável, o código do país.";
  return (
    "Preencha " +
    label.replace(/\*/g, "").trim().toLowerCase() +
    " conforme os dados reais do cadastro. Campos com asterisco são obrigatórios; revise antes de salvar."
  );
}
