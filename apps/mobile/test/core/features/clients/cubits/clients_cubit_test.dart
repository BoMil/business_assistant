import 'package:business_assistant/core/features/clients/api_services/client_api_service.dart';
import 'package:business_assistant/core/features/clients/cubits/clients/clients_cubit.dart';
import 'package:business_assistant/core/features/clients/models/responses/client_response.dart';
import 'package:business_assistant/core/shared/enums/cubit_state.dart';
import 'package:business_assistant/core/utils/api/api_response.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

class _MockClientApiService extends Mock implements ClientApiService {}

ClientResponse _client(String name, {String email = 'test@example.com'}) =>
    ClientResponse(id: name, name: name, phoneNumber: '+381600000000', email: email);

void main() {
  late _MockClientApiService api;
  late ClientsCubit cubit;

  setUp(() {
    api = _MockClientApiService();
    cubit = ClientsCubit(clientApiService: api);
  });

  tearDown(() => cubit.close());

  test('loadClients success emits loaded with clients', () async {
    when(() => api.getClients()).thenAnswer((_) async => ApiResponse.completed([_client('Pera')]));

    await cubit.loadClients();

    expect(cubit.state.currentState, CubitState.loaded);
    expect(cubit.state.clients.map((c) => c.name), ['Pera']);
  });

  test('loadClients error emits error with message', () async {
    when(() => api.getClients()).thenAnswer((_) async => ApiResponse.error('Network down'));

    await cubit.loadClients();

    expect(cubit.state.currentState, CubitState.error);
    expect(cubit.state.errorMessage, 'Network down');
  });

  test('changeSearch filters case-insensitively by name and email', () async {
    when(() => api.getClients()).thenAnswer((_) async => ApiResponse.completed([
          _client('Pera'),
          _client('Mika', email: 'mika@firma.rs'),
        ]));
    await cubit.loadClients();

    cubit.changeSearch('PERA');
    expect(cubit.state.filteredClients.map((c) => c.name), ['Pera']);

    cubit.changeSearch('firma');
    expect(cubit.state.filteredClients.map((c) => c.name), ['Mika']);
  });
}
