export const environment = {
    production: true,
    // Vazio = mesma origem da página: o nginx serve o front e repassa /api/ ao backend.
    // Assim o app funciona em http ou https, por IP ou por domínio, sem rebuild.
    apiUrl: ''
};