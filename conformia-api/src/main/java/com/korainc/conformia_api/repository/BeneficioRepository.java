package com.korainc.conformia_api.repository;

import com.korainc.conformia_api.entity.Beneficio;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BeneficioRepository extends JpaRepository<Beneficio, Long> {

    List<Beneficio> findByFuncionarioIdOrderByTipoAsc(Long funcionarioId);

    List<Beneficio> findAllByOrderByTipoAscFuncionarioNomeAsc();
}
