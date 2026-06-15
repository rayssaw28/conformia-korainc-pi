package com.korainc.conformia_api.service;

import com.korainc.conformia_api.dto.BeneficioRequest;
import com.korainc.conformia_api.dto.BeneficioResponse;
import com.korainc.conformia_api.dto.BeneficioAdminResponse;
import com.korainc.conformia_api.dto.BeneficioLoteRequest;
import com.korainc.conformia_api.entity.Beneficio;
import com.korainc.conformia_api.entity.Funcionario;
import com.korainc.conformia_api.enums.Perfil;
import com.korainc.conformia_api.exception.BusinessException;
import com.korainc.conformia_api.exception.ResourceNotFoundException;
import com.korainc.conformia_api.mapper.BeneficioMapper;
import com.korainc.conformia_api.repository.BeneficioRepository;
import com.korainc.conformia_api.repository.FuncionarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class BeneficioService {

    private final BeneficioRepository repository;
    private final FuncionarioRepository funcionarioRepository;
    private final BeneficioMapper mapper;

    @Transactional
    public BeneficioResponse registrar(Long funcionarioId, BeneficioRequest request) {
        Funcionario funcionario = buscarFuncionario(funcionarioId);
        Beneficio beneficio = Beneficio.builder()
                .funcionario(funcionario)
                .tipo(request.tipo())
                .valor(request.valor())
                .descricao(request.descricao())
                .build();
        return mapper.toResponse(repository.save(beneficio));
    }

    @Transactional
    public List<BeneficioAdminResponse> registrarEmLote(BeneficioLoteRequest request) {
        List<Funcionario> funcionarios = funcionarioRepository.findAllById(request.funcionarioIds());
        if (funcionarios.size() != request.funcionarioIds().stream().distinct().count()) {
            throw new ResourceNotFoundException("Um ou mais colaboradores não foram encontrados.");
        }

        funcionarios.forEach(this::validarColaborador);

        List<Beneficio> beneficios = new java.util.ArrayList<>();
        for (Funcionario funcionario : funcionarios) {
            beneficios.add(Beneficio.builder()
                    .funcionario(funcionario)
                    .tipo(request.tipo())
                    .valor(request.valor())
                    .descricao(request.descricao())
                    .build());
        }
        return repository.saveAll(beneficios).stream()
                .map(mapper::toAdminResponse)
                .toList();
    }

    @Transactional
    public BeneficioResponse atualizar(Long id, BeneficioRequest request) {
        Beneficio beneficio = buscarEntidade(id);
        beneficio.setTipo(request.tipo());
        beneficio.setValor(request.valor());
        beneficio.setDescricao(request.descricao());
        return mapper.toResponse(repository.save(beneficio));
    }

    @Transactional(readOnly = true)
    public List<BeneficioResponse> listarDoFuncionario(Long funcionarioId) {
        return repository.findByFuncionarioIdOrderByTipoAsc(funcionarioId)
                .stream().map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<BeneficioAdminResponse> listarTodos() {
        return repository.findAllByOrderByTipoAscFuncionarioNomeAsc().stream()
                .filter(beneficio -> beneficio.getFuncionario().getPerfil() != Perfil.ADMIN)
                .map(mapper::toAdminResponse)
                .toList();
    }

    @Transactional
    public void inativar(Long id) {
        repository.delete(buscarEntidade(id));
    }

    private Beneficio buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Benefício não encontrado: id " + id));
    }

    private Funcionario buscarFuncionario(Long id) {
        Funcionario funcionario = funcionarioRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Funcionário não encontrado: id " + id));
        validarColaborador(funcionario);
        return funcionario;
    }

    private void validarColaborador(Funcionario funcionario) {
        if (funcionario.getPerfil() == Perfil.ADMIN) {
            throw new BusinessException("A conta administrativa não pode receber benefícios.");
        }
    }
}
